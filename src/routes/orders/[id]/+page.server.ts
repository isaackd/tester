import { error, fail, redirect } from "@sveltejs/kit";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { isInvoicePaid } from "$lib/orders/orderDisplay";
import { logAuditEvent } from "$lib/server/audit";
import { auth } from "$lib/server/auth";
import { convertWaveEstimateToInvoiceForOrder, WaveApiError } from "$lib/server/wave";
import {
	getOrderForDisplayWithFreshInvoiceStatus,
	canCustomerUploadRevision,
} from "$lib/server/orders/revisions";
import { db } from "$lib/server/db";
import { models, orders } from "$lib/server/db/schema";
import { sendRevisionReceivedEmail } from "$lib/server/email";
import { runLoggedDbOperation } from "$lib/server/logger";
import { canAccessModelFile } from "$lib/server/models/access";
import { createSliceJob, replaceQuoteSliceTarget } from "$lib/server/slicer/jobs";
import { getMaterialConfig } from "$lib/server/materialConfigStore";

export const load: PageServerLoad = async (event) => {
	const session = await auth.api.getSession({
		headers: event.request.headers,
	});

	if (!session?.user?.id) {
		throw error(401, "Unauthorized");
	}

	const orderPublicId = event.params.id.trim();
	if (!orderPublicId) {
		throw error(400, "Invalid order ID");
	}

	const order = await getOrderForDisplayWithFreshInvoiceStatus(orderPublicId, {
		requestId: event.locals.requestId,
	});

	if (!order) {
		throw error(404, "Order not found");
	}

	if (order.userId !== session.user.id && !session.user.isAdmin) {
		throw error(403, "Forbidden: You do not have permission to view this order");
	}

	return {
		order,
		session,
		materialConfig: await getMaterialConfig(),
	};
};

export const actions = {
	uploadRevision: async (event) => {
		const { request, params, locals } = event;
		const logger = locals.logger;
		const orderPublicId = params.id.trim();
		const findExistingOrder = () =>
			db.query.orders.findFirst({
				where: eq(orders.publicId, orderPublicId),
				with: {
					quote: {
						columns: {
							id: true,
							publicId: true,
							unit: true,
							material: true,
							infill: true,
						},
					},
				},
			});
		let existingOrder: Awaited<ReturnType<typeof findExistingOrder>> | null = null;
		const session = await auth.api.getSession({
			headers: request.headers,
		});

		if (!session?.user?.id) {
			return { success: false, error: "Unauthorized" };
		}

		if (!orderPublicId) {
			return { success: false, error: "Invalid order ID" };
		}

		const uploadCheck = await canCustomerUploadRevision(orderPublicId, session.user.id);
		if (!uploadCheck.allowed) {
			return {
				success: false,
				error:
					uploadCheck.reason === "Uploads are locked after order pricing"
						? "Revisions are locked after pricing is finalized."
						: uploadCheck.reason === "A revision is already being processed"
							? "A revised file is already slicing. Please wait for it to finish."
							: "Order not found.",
			};
		}

		const formData = await request.formData();
		const uploadedModelId = formData.get("uploadedModelId");
		const rawMessage = formData.get("message");
		const message = typeof rawMessage === "string" ? rawMessage.trim() : "";

		if (typeof uploadedModelId !== "string" || !uploadedModelId.trim()) {
			return { success: false, error: "Upload a revised model file before submitting." };
		}

		try {
			existingOrder = await runLoggedDbOperation(
				logger,
				{ operation: "select", table: "orders" },
				() => findExistingOrder()
			);

			if (!existingOrder) {
				return { success: false, error: "Order not found." };
			}

			const orderRecord = existingOrder;

			const uploadedModel = await runLoggedDbOperation(
				logger,
				{ operation: "select", table: "models" },
				() =>
					db.query.models.findFirst({
						where: eq(models.id, uploadedModelId),
					})
			);

			if (!uploadedModel) {
				return { success: false, error: "Uploaded revised file could not be found." };
			}

			const access = await canAccessModelFile({
				modelId: uploadedModel.id,
				userId: session.user.id,
				isAdmin: Boolean(session.user.isAdmin),
			});

			if (!access.allowed) {
				return { success: false, error: "You do not have access to that uploaded model." };
			}

			await runLoggedDbOperation(logger, { operation: "update", table: "quotes" }, () =>
				replaceQuoteSliceTarget(orderRecord.quoteId, {
					modelId: uploadedModel.id,
					unit: orderRecord.quote.unit,
					material: orderRecord.quote.material,
					infill: orderRecord.quote.infill,
				})
			);

			await runLoggedDbOperation(logger, { operation: "insert", table: "slice_job" }, () =>
				createSliceJob(
					{
						modelId: uploadedModel.id,
						unit: orderRecord.quote.unit,
						material: orderRecord.quote.material,
						infill: orderRecord.quote.infill,
					},
					{
						quoteId: orderRecord.quoteId,
						orderId: orderRecord.id,
						uploadedByUserId: session.user.id,
						revisionMessage: message,
					}
				)
			);

			logger.info(
				{
					requestId: locals.requestId,
					userId: session.user.id,
					orderId: orderRecord.id,
					newStatus: orderRecord.status,
					reasonCode: "customer_revision_uploaded",
				},
				"quote.user_changes_submitted"
			);
			await logAuditEvent({
				eventName: "order.revision_uploaded",
				actorType: "user",
				actorUserId: session.user.id,
				targetUserId: session.user.id,
				orderId: orderRecord.id,
				quoteId: orderRecord.quoteId,
				modelId: uploadedModel.id,
				severity: "info",
				message: `Customer uploaded a revision for order ${orderRecord.publicId}.`,
				metadata: {
					orderStatus: orderRecord.status,
					revisionMessageSummary: message ? message.slice(0, 120) : undefined,
				},
				requestId: locals.requestId,
			});

			let warning: string | undefined;

			try {
				await sendRevisionReceivedEmail({
					orderId: orderRecord.publicId,
					customerEmail: session.user.email,
					customerName: session.user.name,
					fileName: uploadedModel.originalFileName,
				});
			} catch (emailError) {
				logger.error(
					{
						err: emailError,
						requestId: locals.requestId,
						userId: session.user.id,
						orderId: orderRecord.id,
					},
					"email.send.failed"
				);
				warning = "Revised file uploaded, but the confirmation email could not be sent.";
			}

			return {
				success: true,
				message: "Revised file uploaded. Checking whether it can be sliced now.",
				quotePublicId: orderRecord.quote.publicId,
				modelId: uploadedModel.id,
				warning,
			};
		} catch (uploadError) {
			logger.error(
				{
					err: uploadError,
					requestId: locals.requestId,
					userId: session.user.id,
					orderId: existingOrder?.id,
					modelId: typeof uploadedModelId === "string" ? uploadedModelId : undefined,
				},
				"model.upload.failed"
			);
			return {
				success: false,
				error: "We couldn't process that revised file. Please try again.",
			};
		}
	},
	completePayment: async (event) => {
		const { request, params, locals } = event;
		const logger = locals.logger;
		const orderPublicId = params.id.trim();
		const paymentRequestLockTimeoutMs = 2 * 60 * 1000;
		const session = await auth.api.getSession({
			headers: request.headers,
		});

		if (!session?.user?.id) {
			return { success: false, error: "Unauthorized" };
		}

		if (!orderPublicId) {
			return { success: false, error: "Invalid order ID" };
		}

		const order = await getOrderForDisplayWithFreshInvoiceStatus(orderPublicId, {
			requestId: locals.requestId,
		});

		if (!order || order.userId !== session.user.id) {
			return { success: false, error: "Order not found." };
		}

		if (order.status === "cancelled") {
			return { success: false, error: "Cancelled orders cannot be paid." };
		}

		if (!order.pricedAt || order.totalAmount == null || order.subtotalAmount == null) {
			return { success: false, error: "This order is not ready for payment yet." };
		}

		if (isInvoicePaid(order.invoiceStatus)) {
			if (order.waveInvoiceViewUrl) {
				throw redirect(303, order.waveInvoiceViewUrl);
			}

			return { success: false, error: "Payment has already been received for this order." };
		}

		if (order.waveInvoiceId && order.waveInvoiceViewUrl) {
			throw redirect(303, order.waveInvoiceViewUrl);
		}

		if (!order.user) {
			return { success: false, error: "This order is missing customer billing information." };
		}

		if (!order.waveEstimateId) {
			return {
				success: false,
				error: "This order is not ready for payment yet. Please contact support.",
			};
		}

		const now = new Date();
		const staleLockCutoff = new Date(now.getTime() - paymentRequestLockTimeoutMs);
		const claimedOrder = await runLoggedDbOperation(
			logger,
			{ operation: "update", table: "orders" },
			() =>
				db
					.update(orders)
					.set({
						paymentRequestStartedAt: now,
					})
					.where(
						and(
							eq(orders.id, order.id),
							or(
								isNull(orders.paymentRequestStartedAt),
								lt(orders.paymentRequestStartedAt, staleLockCutoff)
							)
						)
					)
					.returning({ id: orders.id })
		);

		if (claimedOrder.length === 0) {
			return fail(409, {
				success: false,
				error: "We're already preparing your invoice. Please wait a moment and try again.",
			});
		}

		let invoice;
		try {
			invoice = await convertWaveEstimateToInvoiceForOrder(order.user, order.waveEstimateId, {
				logger,
				requestId: locals.requestId,
				userId: order.user.id,
				actorType: "user",
				actorUserId: session.user.id,
				targetUserId: order.user.id,
				orderId: order.id,
				orderPublicId: order.publicId,
				quoteId: order.quoteId,
				modelId: order.quote.model.id,
				amountCents: order.totalAmount,
			});
		} catch (paymentError) {
			if (paymentError instanceof WaveApiError) {
				await logAuditEvent({
					eventName: "order.payment_request_failed",
					actorType: "user",
					actorUserId: session.user.id,
					targetUserId: order.user.id,
					orderId: order.id,
					quoteId: order.quoteId,
					modelId: order.quote.model.id,
					severity: "warning",
					message: `Payment request failed for order ${order.publicId}.`,
					metadata: {
						externalService: "wave",
						operation: paymentError.operation,
						errorCode: paymentError.code,
						retryable: paymentError.isRetryable,
					},
					requestId: locals.requestId,
				});

				return fail(502, {
					success: false,
					error: paymentError.isRetryable
						? "Billing is temporarily unavailable. Please try again in a minute."
						: "We couldn't prepare your invoice right now. Please contact support if this keeps happening.",
				});
			}

			throw paymentError;
		} finally {
			if (!invoice) {
				await runLoggedDbOperation(logger, { operation: "update", table: "orders" }, () =>
					db
						.update(orders)
						.set({
							paymentRequestStartedAt: null,
						})
						.where(eq(orders.id, order.id))
				);
			}
		}

		await runLoggedDbOperation(logger, { operation: "update", table: "orders" }, () =>
			db
				.update(orders)
				.set({
					waveInvoiceId: invoice.id,
					waveInvoiceViewUrl: invoice.viewUrl,
					invoiceStatus: invoice.status,
					paymentRequestStartedAt: null,
				})
				.where(eq(orders.id, order.id))
		);

		await logAuditEvent({
			eventName: "order.payment_requested",
			actorType: "user",
			actorUserId: session.user.id,
			targetUserId: order.user.id,
			orderId: order.id,
			quoteId: order.quoteId,
			modelId: order.quote.model.id,
			invoiceId: invoice.id,
			severity: "info",
			message: `Customer requested payment for order ${order.publicId}.`,
			requestId: locals.requestId,
		});

		throw redirect(303, invoice.viewUrl);
	},
};
