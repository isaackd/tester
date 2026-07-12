import { auth, requireAdminPageAccess } from "$lib/server/auth";
import { listAuditEventsForAdminOrder, logAuditEvent } from "$lib/server/audit";
import {
	buildManualOrderPricingSnapshot,
	centsToDollars,
	dollarsToCents,
} from "$lib/orders/orderPricing";
import { resolve } from "$app/paths";
import { unitScale } from "$lib/quotePricing";
import { db } from "$lib/server/db";
import { orders, quotes } from "$lib/server/db/schema";
import { sendManualReviewStatusEmail, sendOrderStatusUpdateEmail } from "$lib/server/email";
import { runLoggedDbOperation, summarizeText } from "$lib/server/logger";
import { saveOrderCompletionPhoto } from "$lib/server/orderPhotos";
import {
	ensureOrderRevisionState,
	getOrderForDisplay,
	getOrderForDisplayWithFreshInvoiceStatus,
} from "$lib/server/orders/revisions";
import { selectBestPackingBox } from "$lib/server/packing";
import { getMaterialConfig } from "$lib/server/materialConfigStore";
import { getPackingConfig } from "$lib/server/packingConfigStore";
import { findLatestQuoteSliceState } from "$lib/server/slicer/jobs";
import { getShippoRate } from "$lib/server/shipping/rates";
import {
	buildWaveOrderLineItems,
	convertWaveEstimateToInvoiceForOrder,
	createWaveEstimateForOrder,
} from "$lib/server/wave";
import { error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { canTransitionOrderStatus, isOrderStatus } from "$lib/orders/orderStatus";
import { calculateTaxAmounts, getTaxLocationForFulfillment } from "$lib/tax";

function parsePackingDimensionsMm(
	analysisJson: string | null | undefined,
	unit: "mm" | "cm" | "in"
) {
	if (!analysisJson) {
		return null;
	}

	try {
		const parsed = JSON.parse(analysisJson) as {
			sizeX?: number;
			sizeY?: number;
			sizeZ?: number;
		};

		if (!parsed.sizeX || !parsed.sizeY || !parsed.sizeZ) {
			return null;
		}

		const scale = unitScale(unit);

		return {
			widthMm: parsed.sizeX * scale,
			heightMm: parsed.sizeY * scale,
			depthMm: parsed.sizeZ * scale,
		};
	} catch {
		return null;
	}
}

function getStatusReasonCode(status: string) {
	switch (status) {
		case "changes_requested":
			return "changes_requested";
		case "cancelled":
			return "admin_cancelled";
		case "printed":
			return "production_started";
		case "pickup":
			return "order_ready";
		case "complete":
			return "order_completed";
		default:
			return "order_status_updated";
	}
}

function toCentsFromAmountString(amount: string) {
	const value = Number(amount);
	if (!Number.isFinite(value)) {
		throw error(400, "The selected shipping rate amount is invalid.");
	}

	return Math.round(value * 100);
}

export const load: PageServerLoad = async (event) => {
	requireAdminPageAccess(
		await auth.api.getSession({
			headers: event.request.headers,
		})
	);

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

	const activeModel = order.activeModel ?? order.currentRevision?.file ?? order.quote.model;
	const itemDimensionsMm = parsePackingDimensionsMm(activeModel.analysisJson, order.quote.unit);
	const itemWeightGrams = order.sliceMetrics?.filamentUsedGrams ?? null;
	let packingDetails: {
		quantity: number;
		itemWeightGrams: number | null;
		totalWeightGrams: number | null;
		itemDimensionsMm: {
			widthMm: number;
			heightMm: number;
			depthMm: number;
		} | null;
		combinedItemDimensionsMm: {
			widthMm: number;
			heightMm: number;
			depthMm: number;
		} | null;
		bestOption: ReturnType<typeof selectBestPackingBox>["bestOption"];
		evaluations: ReturnType<typeof selectBestPackingBox>["evaluations"];
		status: "ready" | "missing_dimensions" | "missing_weight";
	} | null = null;

	if (!itemDimensionsMm) {
		packingDetails = {
			quantity: order.quote.quantity,
			itemWeightGrams,
			totalWeightGrams: itemWeightGrams == null ? null : itemWeightGrams * order.quote.quantity,
			itemDimensionsMm: null,
			combinedItemDimensionsMm: null,
			bestOption: null,
			evaluations: [],
			status: "missing_dimensions",
		};
	} else if (itemWeightGrams == null) {
		packingDetails = {
			quantity: order.quote.quantity,
			itemWeightGrams: null,
			totalWeightGrams: null,
			itemDimensionsMm,
			combinedItemDimensionsMm: null,
			bestOption: null,
			evaluations: [],
			status: "missing_weight",
		};
	} else {
		const packingConfig = await getPackingConfig();
		const selection = selectBestPackingBox({
			boxes: packingConfig.boxes,
			packingConfig,
			items: [
				{
					id: activeModel.id,
					width: itemDimensionsMm.widthMm,
					height: itemDimensionsMm.heightMm,
					depth: itemDimensionsMm.depthMm,
					quantity: order.quote.quantity,
					weightGrams: itemWeightGrams,
				},
			],
		});

		packingDetails = {
			quantity: order.quote.quantity,
			itemWeightGrams,
			totalWeightGrams: itemWeightGrams * order.quote.quantity,
			itemDimensionsMm,
			combinedItemDimensionsMm: selection.bestOption?.combinedDimensions
				? {
						widthMm: selection.bestOption.combinedDimensions.width,
						heightMm: selection.bestOption.combinedDimensions.height,
						depthMm: selection.bestOption.combinedDimensions.depth,
					}
				: null,
			bestOption: selection.bestOption,
			evaluations: selection.evaluations,
			status: "ready",
		};
	}

	return {
		order,
		auditEvents: await listAuditEventsForAdminOrder(order.id, order.quoteId),
		packingDetails,
		materialConfig: await getMaterialConfig(),
	};
};

export const actions: Actions = {
	updateStatus: async (event) => {
		const { request, params, locals } = event;
		const logger = locals.logger;
		const session = requireAdminPageAccess(await auth.api.getSession({ headers: request.headers }));

		const formData = await request.formData();
		const status = formData.get("status") as string;
		const orderPublicId = params.id.trim();
		const rawManualTotal = formData.get("manualTotal");
		const rawManualShippingCost = formData.get("manualShippingCost");
		const rawShippingPricingMode = formData.get("shippingPricingMode");
		const rawSelectedShippingRateObjectId = formData.get("selectedShippingRateObjectId");
		const rawAdminStatusMessage = formData.get("adminStatusMessage");
		const completionPhoto = formData.get("completionPhoto");
		const adminStatusMessage =
			typeof rawAdminStatusMessage === "string" ? rawAdminStatusMessage.trim() : "";

		if (!isOrderStatus(status)) {
			return { success: false, error: "Invalid status" };
		}

		const order = await getOrderForDisplay(orderPublicId);

		if (!order) {
			return { success: false, error: "Order not found" };
		}

		const orderId = order.id;
		const currentStatus = order.status ?? "";

		if (!isOrderStatus(currentStatus)) {
			return { success: false, error: "Current order status is invalid." };
		}

		if (status === "pending" && ["pending_review", "changes_requested"].includes(currentStatus)) {
			if (typeof rawManualTotal !== "string") {
				return {
					success: false,
					error: "Manual review orders need a final price before approval.",
				};
			}

			const manualTotal = Number(rawManualTotal);
			if (!Number.isFinite(manualTotal) || manualTotal <= 0) {
				return { success: false, error: "Enter a valid final price before approving this order." };
			}

			let manualShippingSubtotalCents = order.shippingSubtotalCents ?? 0;
			let shippingCurrency: string | null =
				order.fulfillmentMethod === "delivery" ? (order.shippingCurrency ?? "CAD") : null;
			let shippingCarrier: string | null = null;
			let shippingServiceLevel: string | null = null;
			let shippingRateToken: string | null = null;
			let shippingEstimatedDays: number | null = null;
			let shippingArrivesBy: string | null = null;
			let shippingSelectedAt: Date | null = null;
			if (order.fulfillmentMethod === "delivery") {
				const shippingPricingMode =
					rawShippingPricingMode === "shippo" ? "shippo" : "manual";

				if (shippingPricingMode === "shippo") {
					if (typeof rawSelectedShippingRateObjectId !== "string") {
						return {
							success: false,
							error: "Select a Shippo delivery rate before approving this order.",
						};
					}

					const selectedRateObjectId = rawSelectedShippingRateObjectId.trim();
					if (!selectedRateObjectId) {
						return {
							success: false,
							error: "Select a Shippo delivery rate before approving this order.",
						};
					}

					try {
						const selectedRate = await getShippoRate(selectedRateObjectId);
						manualShippingSubtotalCents = toCentsFromAmountString(selectedRate.amount);
						shippingCurrency = selectedRate.currency;
						shippingCarrier = selectedRate.provider;
						shippingServiceLevel = selectedRate.servicelevel.name ?? null;
						shippingRateToken = selectedRate.objectId;
						shippingEstimatedDays = selectedRate.estimatedDays ?? null;
						shippingArrivesBy = selectedRate.arrivesBy ?? null;
						shippingSelectedAt = new Date();
					} catch {
						return {
							success: false,
							error:
								"The selected Shippo delivery rate is no longer available. Refresh the rates and try again.",
						};
					}
				} else {
					if (typeof rawManualShippingCost !== "string") {
						return {
							success: false,
							error: "Delivery orders need a shipping cost before approval.",
						};
					}

					const manualShippingCost = Number(rawManualShippingCost);
					if (!Number.isFinite(manualShippingCost) || manualShippingCost < 0) {
						return {
							success: false,
							error: "Enter a valid shipping cost before approving this delivery order.",
						};
					}

					manualShippingSubtotalCents = dollarsToCents(manualShippingCost);
				}
			}

			if (!order.user) {
				return {
					success: false,
					error:
						"This order must belong to a customer account before a Wave document can be created.",
				};
			}

			const revisionState = await ensureOrderRevisionState(orderId);
			if (!revisionState?.currentRevisionId) {
				return { success: false, error: "This order does not have an active revision to approve." };
			}

			if (!order.currentRevision?.file?.id) {
				return {
					success: false,
					error: "This order does not have a revision file ready to approve.",
				};
			}

			const approvedModelId = order.currentRevision.file.id;
			const latestSliceState = await findLatestQuoteSliceState(
				{
					modelId: approvedModelId,
					unit: order.quote.unit,
					material: order.quote.material,
					infill: order.quote.infill,
				},
				order.quoteId
			);

			if (!latestSliceState.job) {
				return {
					success: false,
					error: "The latest revision has not been sliced yet. Please wait for slicing to finish.",
				};
			}

			if (latestSliceState.job.status === "pending" || latestSliceState.job.status === "slicing") {
				return {
					success: false,
					error: "The latest revision is still slicing. Please wait for the slice to finish.",
				};
			}

			if (latestSliceState.job.status !== "completed" || !latestSliceState.result) {
				return {
					success: false,
					error:
						latestSliceState.job.lastError ??
						"Automatic slicing failed and this order remains in manual review.",
				};
			}

			await runLoggedDbOperation(logger, { operation: "update", table: "quotes" }, () =>
				db
					.update(quotes)
					.set({
						modelId: approvedModelId,
						status: "quoted",
						statusMessage: null,
					})
					.where(eq(quotes.id, order.quoteId))
			);

			const pricingSnapshot = buildManualOrderPricingSnapshot(dollarsToCents(manualTotal));
			const taxLocation = getTaxLocationForFulfillment({
				fulfillmentMethod: order.fulfillmentMethod,
				countryCode: order.shippingCountryCode,
				provinceCode: order.shippingStateProvince,
			});

			if (
				order.fulfillmentMethod === "delivery" &&
				(!taxLocation.countryCode || !taxLocation.provinceCode)
			) {
				return {
					success: false,
					error:
						"This delivery order is missing its shipping country or province. Save the shipping details before approval.",
				};
			}

			const taxSummary = calculateTaxAmounts({
				subtotalAmount: pricingSnapshot.totalCents,
				shippingAmount: manualShippingSubtotalCents,
				countryCode: taxLocation.countryCode,
				provinceCode: taxLocation.provinceCode,
			});
			const estimate =
				order.waveEstimateId && order.waveEstimateViewUrl
					? { id: order.waveEstimateId, viewUrl: order.waveEstimateViewUrl }
					: await createWaveEstimateForOrder(
							order.user,
							buildWaveOrderLineItems({
								quantity: order.quote.quantity,
								subtotalAmountCents: taxSummary.subtotalAmount,
								shippingAmountCents: taxSummary.shippingAmount,
								taxAmountCents: taxSummary.taxAmount,
								taxProvince: taxSummary.taxProvince,
								modelFileName: order.quote.model.originalFileName,
							}),
							{
								logger,
								requestId: locals.requestId,
								userId: order.user.id,
								actorType: "admin",
								actorUserId: session.user.id,
								targetUserId: order.user.id,
								orderId,
								quoteId: order.quoteId,
								modelId: order.quote.model.id,
								amountCents: taxSummary.totalAmount,
							}
						);
			const invoice =
				order.waveInvoiceId && order.waveInvoiceViewUrl
					? {
							id: order.waveInvoiceId,
							viewUrl: order.waveInvoiceViewUrl,
							status: order.invoiceStatus ?? "SENT",
						}
					: await convertWaveEstimateToInvoiceForOrder(order.user, estimate.id, {
							logger,
							requestId: locals.requestId,
							userId: order.user.id,
							actorType: "admin",
							actorUserId: session.user.id,
							targetUserId: order.user.id,
							orderId,
							orderPublicId: order.publicId,
							quoteId: order.quoteId,
							modelId: order.quote.model.id,
							amountCents: taxSummary.totalAmount,
						});

			await runLoggedDbOperation(logger, { operation: "update", table: "orders" }, () =>
				db
					.update(orders)
					.set({
						status: "pending",
						adminStatusMessage: null,
						waveEstimateId: estimate.id,
						waveEstimateViewUrl: estimate.viewUrl,
						waveInvoiceId: invoice.id,
						waveInvoiceViewUrl: invoice.viewUrl,
						invoiceStatus: invoice.status,
						pricingMode: pricingSnapshot.pricingMode,
						materialSubtotalCents: pricingSnapshot.materialSubtotalCents,
						productionSubtotalCents: pricingSnapshot.productionSubtotalCents,
						feesSubtotalCents: pricingSnapshot.feesSubtotalCents,
						shippingSubtotalCents: manualShippingSubtotalCents,
						shippingCurrency,
						shippingCarrier,
						shippingServiceLevel,
						shippingRateToken,
						shippingEstimatedDays,
						shippingArrivesBy,
						shippingSelectedAt,
						totalCents: taxSummary.totalAmount,
						subtotalAmount: taxSummary.subtotalAmount,
						shippingAmount: taxSummary.shippingAmount,
						taxAmount: taxSummary.taxAmount,
						taxRate: taxSummary.taxRate,
						totalAmount: taxSummary.totalAmount,
						taxProvince: taxSummary.taxProvince,
						approvedRevisionId: revisionState.currentRevisionId,
						pricedAt: new Date(),
						pricedByUserId: session.user.id,
					})
					.where(eq(orders.id, orderId))
			);

			logger.info(
				{
					requestId: locals.requestId,
					adminUserId: session.user.id,
					targetUserId: order.user.id,
					orderId,
					quoteId: order.quoteId,
					action: "approve_quote",
					oldStatus: order.status,
					newStatus: "pending",
					estimatedPriceCents: taxSummary.totalAmount,
					material: order.quote.material,
					process: "3d_printing",
					quantity: order.quote.quantity,
				},
				"admin.order.status_changed"
			);
			logger.info(
				{
					requestId: locals.requestId,
					userId: order.user.id,
					orderId,
					quoteId: order.quoteId,
					oldStatus: order.status,
					newStatus: "pending",
					estimatedPriceCents: taxSummary.totalAmount,
				},
				"order.status_changed"
			);
			logger.info(
				{
					requestId: locals.requestId,
					adminUserId: session.user.id,
					userId: order.user.id,
					orderId,
					quoteId: order.quoteId,
					estimatedPriceCents: taxSummary.totalAmount,
				},
				"quote.approved"
			);
			await logAuditEvent({
				eventName: "quote.approved",
				actorType: "admin",
				actorUserId: session.user.id,
				targetUserId: order.user.id,
				quoteId: order.quoteId,
				orderId,
				modelId: order.quote.model.id,
				severity: "info",
				message: `Quote ${order.quote.publicId} was approved and priced.`,
				metadata: {
					oldStatus: order.status,
					newStatus: "pending",
					totalCents: taxSummary.totalAmount,
				},
				requestId: locals.requestId,
			});
			await logAuditEvent({
				eventName: "admin.order.updated",
				actorType: "admin",
				actorUserId: session.user.id,
				targetUserId: order.user.id,
				quoteId: order.quoteId,
				orderId,
				modelId: order.quote.model.id,
				severity: "info",
				message: `Admin approved order ${order.publicId}.`,
				metadata: {
					action: "approve_quote",
					oldStatus: order.status,
					newStatus: "pending",
				},
				requestId: locals.requestId,
			});
			await logAuditEvent({
				eventName: "order.status_changed",
				actorType: "admin",
				actorUserId: session.user.id,
				targetUserId: order.user.id,
				quoteId: order.quoteId,
				orderId,
				modelId: order.quote.model.id,
				severity: "info",
				message: `Order ${order.publicId} status changed to pending.`,
				metadata: {
					oldStatus: order.status,
					newStatus: "pending",
				},
				requestId: locals.requestId,
			});

			let warning: string | undefined;

			try {
				await sendManualReviewStatusEmail({
					orderId: order.publicId,
					customerEmail: order.user.email,
					customerName: order.user.name,
					status: "pending",
					manualTotal: centsToDollars(taxSummary.totalAmount),
					invoiceUrl: invoice.viewUrl,
					orderUrl: new URL(resolve("/orders/[id]", { id: order.publicId }), event.url).toString(),
				});
			} catch (emailError) {
				logger.error(
					{
						err: emailError,
						requestId: locals.requestId,
						orderId,
						quoteId: order.quoteId,
					},
					"email.send.failed"
				);
				warning = "Order approved, but the customer email could not be sent.";
			}

			return {
				success: true,
				status,
				warning,
			};
		}

		if (!canTransitionOrderStatus(currentStatus, status)) {
			return {
				success: false,
				error: `Orders cannot move from ${currentStatus.replaceAll("_", " ")} to ${status.replaceAll("_", " ")}.`,
			};
		}

		if (status === "changes_requested" || status === "cancelled") {
			if (status === "changes_requested" && (order.pricedAt || order.approvedRevisionId)) {
				return {
					success: false,
					error: "This order has already been finalized. Revisions are locked after approval.",
				};
			}

			if (!adminStatusMessage) {
				return {
					success: false,
					error:
						status === "changes_requested"
							? "Enter a message so the customer knows what needs to change."
							: "Enter a message so the customer knows why this order was cancelled.",
				};
			}
		}

		let storedCompletionPhoto:
			| {
					storedFileName: string;
					originalFileName: string;
					contentType: string;
			  }
			| undefined;

		if (completionPhoto instanceof File && completionPhoto.size > 0) {
			if (status !== "complete") {
				return {
					success: false,
					error: "Completion photos can only be uploaded when archiving a completed order.",
				};
			}

			try {
				storedCompletionPhoto = await saveOrderCompletionPhoto(order.publicId, completionPhoto);
			} catch (photoError) {
				return {
					success: false,
					error:
						photoError instanceof Error
							? photoError.message
							: "We couldn't save that completion photo.",
				};
			}
		}

		await runLoggedDbOperation(logger, { operation: "update", table: "orders" }, () =>
			db
				.update(orders)
				.set({
					status: status as any,
					adminStatusMessage:
						status === "changes_requested" || status === "cancelled" ? adminStatusMessage : null,
					completionPhotoPath: storedCompletionPhoto?.storedFileName ?? undefined,
					completionPhotoOriginalName: storedCompletionPhoto?.originalFileName ?? undefined,
					completionPhotoContentType: storedCompletionPhoto?.contentType ?? undefined,
					completionPhotoUploadedAt: storedCompletionPhoto ? new Date() : undefined,
					completionPhotoUploadedByUserId: storedCompletionPhoto ? session.user.id : undefined,
				})
				.where(eq(orders.id, orderId))
		);

		const reasonCode = getStatusReasonCode(status);

		logger.info(
			{
				requestId: locals.requestId,
				adminUserId: session.user.id,
				targetUserId: order.user?.id,
				orderId,
				quoteId: order.quoteId,
				action: "update_order_status",
				oldStatus: order.status,
				newStatus: status,
				reasonCode,
			},
			"admin.order.status_changed"
		);
		logger.info(
			{
				requestId: locals.requestId,
				userId: order.user?.id,
				orderId,
				quoteId: order.quoteId,
				oldStatus: order.status,
				newStatus: status,
				reasonCode,
			},
			"order.status_changed"
		);
		await logAuditEvent({
			eventName: "admin.order.updated",
			actorType: "admin",
			actorUserId: session.user.id,
			targetUserId: order.user?.id,
			quoteId: order.quoteId,
			orderId,
			modelId: order.quote.model.id,
			severity: status === "cancelled" ? "warning" : "info",
			message:
				status === "cancelled"
					? `Admin cancelled order ${order.publicId}.`
					: `Admin updated order ${order.publicId} to ${status.replaceAll("_", " ")}.`,
			metadata: {
				oldStatus: order.status,
				newStatus: status,
				hasCompletionPhoto: Boolean(storedCompletionPhoto),
			},
			requestId: locals.requestId,
		});
		await logAuditEvent({
			eventName: "order.status_changed",
			actorType: "admin",
			actorUserId: session.user.id,
			targetUserId: order.user?.id,
			quoteId: order.quoteId,
			orderId,
			modelId: order.quote.model.id,
			severity: status === "cancelled" ? "warning" : "info",
			message: `Order ${order.publicId} status changed to ${status.replaceAll("_", " ")}.`,
			metadata: {
				oldStatus: order.status,
				newStatus: status,
				hasCompletionPhoto: Boolean(storedCompletionPhoto),
			},
			requestId: locals.requestId,
		});
		if (status === "changes_requested") {
			logger.info(
				{
					requestId: locals.requestId,
					adminUserId: session.user.id,
					userId: order.user?.id,
					orderId,
					quoteId: order.quoteId,
					reasonCode: "changes_requested",
					noteLength: adminStatusMessage.length,
					noteSummary: summarizeText(adminStatusMessage, 120),
				},
				"quote.admin_changes_requested"
			);
			await logAuditEvent({
				eventName: "quote.admin_changes_requested",
				actorType: "admin",
				actorUserId: session.user.id,
				targetUserId: order.user?.id,
				quoteId: order.quoteId,
				orderId,
				modelId: order.quote.model.id,
				severity: "warning",
				message: `Admin requested changes for quote ${order.quote.publicId}.`,
				metadata: {
					noteSummary: summarizeText(adminStatusMessage, 120),
				},
				requestId: locals.requestId,
			});
		}
		if (status === "cancelled") {
			logger.info(
				{
					requestId: locals.requestId,
					adminUserId: session.user.id,
					userId: order.user?.id,
					orderId,
					quoteId: order.quoteId,
					reasonCode: "admin_cancelled",
				},
				"order.cancelled"
			);
			logger.info(
				{
					requestId: locals.requestId,
					adminUserId: session.user.id,
					userId: order.user?.id,
					orderId,
					quoteId: order.quoteId,
					reasonCode: "admin_cancelled",
				},
				"quote.rejected"
			);
			await logAuditEvent({
				eventName: "quote.rejected",
				actorType: "admin",
				actorUserId: session.user.id,
				targetUserId: order.user?.id,
				quoteId: order.quoteId,
				orderId,
				modelId: order.quote.model.id,
				severity: "warning",
				message: `Quote ${order.quote.publicId} was rejected.`,
				metadata: {
					reasonCode: "admin_cancelled",
					noteSummary: summarizeText(adminStatusMessage, 120),
				},
				requestId: locals.requestId,
			});
		}

		let warning: string | undefined;
		const orderUrl = new URL(resolve("/orders/[id]", { id: order.publicId }), event.url).toString();

		if ((status === "changes_requested" || status === "cancelled") && order.user?.email) {
			try {
				await sendManualReviewStatusEmail({
					orderId: order.publicId,
					customerEmail: order.user.email,
					customerName: order.user.name,
					status,
					adminStatusMessage,
				});
			} catch (emailError) {
				logger.error(
					{
						err: emailError,
						requestId: locals.requestId,
						orderId,
						quoteId: order.quoteId,
					},
					"email.send.failed"
				);
				warning =
					status === "changes_requested"
						? "Changes were saved, but the customer email could not be sent."
						: "Order cancelled, but the customer email could not be sent.";
			}
		}

		if (
			(status === "printed" || status === "pickup" || status === "complete") &&
			order.user?.email
		) {
			try {
				await sendOrderStatusUpdateEmail({
					orderId: order.publicId,
					customerEmail: order.user.email,
					customerName: order.user.name,
					status,
					fulfillmentMethod: order.fulfillmentMethod,
					adminStatusMessage: adminStatusMessage || undefined,
					orderUrl,
				});
			} catch (emailError) {
				logger.error(
					{
						err: emailError,
						requestId: locals.requestId,
						orderId,
						quoteId: order.quoteId,
					},
					"email.send.failed"
				);
				warning = "Order status was updated, but the customer email could not be sent.";
			}
		}

		return {
			success: true,
			status,
			warning,
		};
	},
};
