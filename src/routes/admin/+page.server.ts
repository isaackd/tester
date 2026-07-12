import { db } from "$lib/server/db";
import { orders } from "$lib/server/db/schema";
import type { PageServerLoad } from "./$types";
import { auth, requireAdminPageAccess } from "$lib/server/auth";
import { getOrderForDisplayWithFreshInvoiceStatus } from "$lib/server/orders/revisions";
import { and, desc, eq, inArray, notInArray, sql } from "drizzle-orm";

const PAGE_SIZE = 10;
const ARCHIVED_STATUSES = ["complete", "cancelled"];
const NON_BILLABLE_STATUSES = ["pending_review", "changes_requested"];

type AdminTab = "paid" | "payment-pending" | "archived";

function parseTab(rawTab: string | null): AdminTab {
	if (rawTab === "paid" || rawTab === "payment-pending" || rawTab === "archived") {
		return rawTab;
	}

	return "paid";
}

function parsePage(rawPage: string | null) {
	const parsed = Number.parseInt(rawPage ?? "1", 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function getTabWhereClause(tab: AdminTab) {
	if (tab === "archived") {
		return inArray(orders.status, ARCHIVED_STATUSES);
	}

	if (tab === "paid") {
		return and(
			notInArray(orders.status, ARCHIVED_STATUSES),
			sql`coalesce(lower(${orders.invoiceStatus}), '') = 'paid'`
		);
	}

	return and(
		notInArray(orders.status, ARCHIVED_STATUSES),
		sql`coalesce(lower(${orders.invoiceStatus}), '') != 'paid'`
	);
}

export const load: PageServerLoad = async (event) => {
	const session = requireAdminPageAccess(
		await auth.api.getSession({
			headers: event.request.headers,
		})
	);

	const tab = parseTab(event.url.searchParams.get("tab"));
	const requestedPage = parsePage(event.url.searchParams.get("page"));

	const [
		paymentPendingCountRow,
		archivedCountRow,
		pendingPickupRow,
		queueValueRow,
		paidCountRow,
		quotedCountRow,
	] = await Promise.all([
		db
			.select({ count: sql<number>`cast(count(*) as integer)` })
			.from(orders)
			.where(
				and(
					notInArray(orders.status, ARCHIVED_STATUSES),
					sql`coalesce(lower(${orders.invoiceStatus}), '') != 'paid'`
				)
			),
		db
			.select({ count: sql<number>`cast(count(*) as integer)` })
			.from(orders)
			.where(inArray(orders.status, ARCHIVED_STATUSES)),
		db
			.select({ count: sql<number>`cast(count(*) as integer)` })
			.from(orders)
			.where(eq(orders.status, "pickup")),
		db
			.select({
				total: sql<number>`coalesce(sum(coalesce(${orders.totalAmount}, ${orders.totalCents})), 0)`,
			})
			.from(orders)
			.where(
				and(
					notInArray(orders.status, [...ARCHIVED_STATUSES, ...NON_BILLABLE_STATUSES]),
					sql`${orders.totalAmount} is not null or ${orders.totalCents} is not null`
				)
			),
		db
			.select({ count: sql<number>`cast(count(*) as integer)` })
			.from(orders)
			.where(
				and(
					notInArray(orders.status, ARCHIVED_STATUSES),
					sql`coalesce(lower(${orders.invoiceStatus}), '') = 'paid'`
				)
			),
		db
			.select({ count: sql<number>`cast(count(*) as integer)` })
			.from(orders)
			.where(
				and(
					notInArray(orders.status, [...ARCHIVED_STATUSES, ...NON_BILLABLE_STATUSES]),
					sql`${orders.pricedAt} is not null`,
					sql`coalesce(lower(${orders.invoiceStatus}), '') != 'paid'`
				)
			),
	]);

	const paymentPendingCount = Number(paymentPendingCountRow[0]?.count ?? 0);
	const archivedCount = Number(archivedCountRow[0]?.count ?? 0);
	const pendingPickupCount = Number(pendingPickupRow[0]?.count ?? 0);
	const queueValue = Number(queueValueRow[0]?.total ?? 0) / 100;
	const paidCount = Number(paidCountRow[0]?.count ?? 0);
	const quotedCount = Number(quotedCountRow[0]?.count ?? 0);

	const totalOrders =
		tab === "archived" ? archivedCount : tab === "paid" ? paidCount : paymentPendingCount;
	const totalPages = Math.max(1, Math.ceil(totalOrders / PAGE_SIZE));
	const currentPage = Math.min(requestedPage, totalPages);
	const offset = (currentPage - 1) * PAGE_SIZE;

	const pageOrderRows =
		totalOrders === 0
			? []
			: await db.query.orders.findMany({
					columns: { id: true },
					where: getTabWhereClause(tab),
					orderBy: [desc(orders.createdAt)],
					limit: PAGE_SIZE,
					offset,
				});

	const pageOrders = (
		await Promise.all(
			pageOrderRows.map((order) =>
				getOrderForDisplayWithFreshInvoiceStatus(order.id, {
					requestId: event.locals.requestId,
				})
			)
		)
	).filter(
		(
			order
		): order is NonNullable<Awaited<ReturnType<typeof getOrderForDisplayWithFreshInvoiceStatus>>> =>
			order !== null
	);

	return {
		orders: pageOrders,
		tab,
		currentPage,
		pageSize: PAGE_SIZE,
		totalPages,
		totalOrders,
		paymentPendingCount,
		archivedCount,
		pendingPickupCount,
		queueValue,
		paidCount,
		quotedCount,
		session,
	};
};
