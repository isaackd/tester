import { db } from "$lib/server/db";
import { error, json } from "@sveltejs/kit";
import { orders } from "$lib/server/db/schema";
import { logAuditEvent } from "$lib/server/audit";
import { eq } from "drizzle-orm";
import { auth } from "$lib/server/auth";
import { runLoggedDbOperation } from "$lib/server/logger";
import { sameOriginJsonGuard } from "$lib/server/security/request";
import { canTransitionOrderStatus, isOrderStatus } from "$lib/orders/orderStatus";

export async function POST(event) {
	const logger = event.locals.logger;
	const originError = sameOriginJsonGuard(event);
	if (originError) {
		return originError;
	}

	const session = await auth.api.getSession({
		headers: event.request.headers,
	});

	if (!session?.user?.id || !session.user.isAdmin) {
		logger.warn(
			{
				requestId: event.locals.requestId,
				userId: session?.user?.id,
				reason: "admin_required",
			},
			"admin.access_denied"
		);
		throw error(401, "Unauthenticated");
	}

	const { orderId, status } = await event.request.json();

	if (!isOrderStatus(status)) {
		throw error(400, "Invalid status");
	}

	const order = await runLoggedDbOperation(logger, { operation: "select", table: "orders" }, () =>
		db.query.orders.findFirst({
			where: eq(orders.id, orderId),
		})
	);

	if (!order) {
		throw error(404, "Order not found");
	}

	if (
		status === "pending" &&
		(order.status === "pending_review" || order.status === "changes_requested")
	) {
		throw error(400, "Manual review orders must be approved from the order detail page.");
	}

	if (!isOrderStatus(order.status ?? "")) {
		throw error(400, "Current order status is invalid.");
	}

	if (!canTransitionOrderStatus(order.status, status)) {
		throw error(400, `Orders cannot move from ${order.status} to ${status}.`);
	}

	await runLoggedDbOperation(logger, { operation: "update", table: "orders" }, () =>
		db
			.update(orders)
			.set({
				status,
			})
			.where(eq(orders.id, orderId))
	);

	logger.info(
		{
			requestId: event.locals.requestId,
			adminUserId: session.user.id,
			targetUserId: order.userId ?? undefined,
			orderId,
			action: "order_status_update",
			oldStatus: order.status,
			newStatus: status,
		},
		"admin.order.status_changed"
	);
	logger.info(
		{
			requestId: event.locals.requestId,
			userId: order.userId ?? undefined,
			orderId,
			oldStatus: order.status,
			newStatus: status,
		},
		"order.status_changed"
	);
	await logAuditEvent({
		eventName: "admin.order.updated",
		actorType: "admin",
		actorUserId: session.user.id,
		targetUserId: order.userId ?? undefined,
		orderId,
		quoteId: order.quoteId,
		severity: "info",
		message: `Admin updated order ${order.publicId} to ${status.replaceAll("_", " ")}.`,
		metadata: {
			oldStatus: order.status,
			newStatus: status,
		},
		requestId: event.locals.requestId,
	});
	await logAuditEvent({
		eventName: "order.status_changed",
		actorType: "admin",
		actorUserId: session.user.id,
		targetUserId: order.userId ?? undefined,
		orderId,
		quoteId: order.quoteId,
		severity: "info",
		message: `Order ${order.publicId} status changed to ${status.replaceAll("_", " ")}.`,
		metadata: {
			oldStatus: order.status,
			newStatus: status,
		},
		requestId: event.locals.requestId,
	});

	return json({ success: true }, { status: 200 });
}
