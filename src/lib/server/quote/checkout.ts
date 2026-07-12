import { error, redirect } from "@sveltejs/kit";
import { resolve } from "$app/paths";
import { and, desc, eq, isNull } from "drizzle-orm";
import { buildCalculatedOrderPricingSnapshot } from "$lib/orders/orderPricing";
import { logAuditEvent } from "$lib/server/audit";
import { db } from "$lib/server/db";
import { models, orders, quotes, sliceResults } from "$lib/server/db/schema";
import { logger, runLoggedDbOperation } from "$lib/server/logger";
import { selectBestPackingBox } from "$lib/server/packing";
import { getMaterialCatalog } from "$lib/server/materialConfigStore";
import { getPackingConfig } from "$lib/server/packingConfigStore";
import { parseStoredOrderFulfillment } from "$lib/server/quote/fulfillment";
import { hashQuoteSessionToken } from "$lib/server/quote/session";
import { getShippoRate, type ShippoRatesInput } from "$lib/server/shipping/rates";
import { buildWaveOrderLineItems, createWaveEstimateForOrder } from "$lib/server/wave";
import { createOrderRevision } from "$lib/server/orders/revisions";
import { generateOrderPublicId, insertWithPublicIdRetry } from "$lib/server/publicIds";
import { getQuotePricingConfig } from "$lib/server/quotePricingConfig";
import {
	getShippoAddressValidationMessage,
	isShippoAddressValid,
	ShippoAddressValidationError,
	validateAddressWithShippo,
} from "$lib/server/shipping/addressValidation";
import { isQuoteHiddenFromCustomer } from "$lib/server/quote/access";
import { calculateTaxAmounts, getTaxLocationForFulfillment } from "$lib/tax";
import { unitScale } from "$lib/quotePricing";

export type OrderShippingAddressInput = ShippoRatesInput["address_to"];

export type OrderFulfillmentInput = {
	fulfillmentMethod: "delivery" | "pickup";
	address?: OrderShippingAddressInput;
	selectedRateObjectId?: string;
};

function resolveOrderFulfillment(
	quote: { checkoutStateJson: string | null },
	fulfillment?: OrderFulfillmentInput
) {
	return fulfillment ?? parseStoredOrderFulfillment(quote.checkoutStateJson) ?? undefined;
}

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

function buildShippingParcel(args: {
	analysisJson: string | null | undefined;
	unit: "mm" | "cm" | "in";
	quantity: number;
	modelId: string;
	itemWeightGrams: number | null | undefined;
	packingConfig: Parameters<typeof selectBestPackingBox>[0]["packingConfig"];
	boxes?: Parameters<typeof selectBestPackingBox>[0]["boxes"];
}) {
	const itemDimensionsMm = parsePackingDimensionsMm(args.analysisJson, args.unit);
	const itemWeightGrams = args.itemWeightGrams ?? null;

	if (!itemDimensionsMm || itemWeightGrams == null) {
		return null;
	}

	const packingSelection = selectBestPackingBox({
		boxes: args.boxes,
		packingConfig: args.packingConfig,
		items: [
			{
				id: args.modelId,
				width: itemDimensionsMm.widthMm,
				height: itemDimensionsMm.heightMm,
				depth: itemDimensionsMm.depthMm,
				quantity: args.quantity,
				weightGrams: itemWeightGrams,
			},
		],
	});
	const bestPackingOption = packingSelection?.bestOption ?? null;

	if (!bestPackingOption) {
		return null;
	}

	return {
		length: Number((bestPackingOption.box.widthMm / 10).toFixed(1)),
		width: Number((bestPackingOption.box.depthMm / 10).toFixed(1)),
		height: Number((bestPackingOption.box.heightMm / 10).toFixed(1)),
		weight: Number((bestPackingOption.totalPackedWeightGrams / 1000).toFixed(2)),
		distance_unit: "cm" as const,
		mass_unit: "kg" as const,
	};
}

function mapShippingAddressToOrderColumns(address: OrderShippingAddressInput | undefined) {
	if (!address) {
		return {
			shippingName: null,
			shippingPhone: null,
			shippingEmail: null,
			shippingAddressLine1: null,
			shippingAddressLine2: null,
			shippingCityLocality: null,
			shippingStateProvince: null,
			shippingPostalCode: null,
			shippingCountryCode: null,
		};
	}

	return {
		shippingName: address.name,
		shippingPhone: address.phone ?? null,
		shippingEmail: address.email ?? null,
		shippingAddressLine1: address.address_line_1,
		shippingAddressLine2: address.address_line_2 ?? null,
		shippingCityLocality: address.city_locality,
		shippingStateProvince: address.state_province,
		shippingPostalCode: address.postal_code,
		shippingCountryCode: address.country_code,
	};
}

function toCentsFromAmountString(amount: string) {
	const value = Number(amount);
	if (!Number.isFinite(value)) {
		throw error(400, "The selected shipping rate amount is invalid.");
	}

	return Math.round(value * 100);
}

function assertQuoteAvailableForCustomer(
	quote: Pick<typeof quotes.$inferSelect, "hiddenFromDashboard">
) {
	if (isQuoteHiddenFromCustomer(quote)) {
		throw error(404, "Quote not found");
	}
}

async function assertValidDeliveryAddress(address: OrderShippingAddressInput) {
	try {
		const validation = await validateAddressWithShippo(address);

		if (!isShippoAddressValid(validation)) {
			throw error(400, getShippoAddressValidationMessage(validation));
		}
	} catch (cause) {
		if (cause && typeof cause === "object" && "status" in cause) {
			throw cause;
		}

		if (cause instanceof ShippoAddressValidationError) {
			throw error(
				400,
				"We couldn't validate this Canadian delivery address. Please check it and try again."
			);
		}

		throw error(503, "Delivery address validation is unavailable right now. Please try again.");
	}
}

async function claimQuoteForUser(args: {
	quote: typeof quotes.$inferSelect;
	userId: string;
	sessionToken: string | null;
}) {
	if (args.quote.userId === args.userId) {
		return;
	}

	if (args.quote.userId) {
		throw error(403, "This quote belongs to another account");
	}

	if (!args.sessionToken) {
		throw error(403, "This quote cannot be claimed by the current session");
	}

	const sessionTokenHash = hashQuoteSessionToken(args.sessionToken);

	if (!args.quote.sessionTokenHash || args.quote.sessionTokenHash !== sessionTokenHash) {
		throw error(403, "This quote cannot be claimed by the current session");
	}

	await runLoggedDbOperation(logger, { operation: "transaction", table: "quotes" }, () =>
		db.transaction(async (tx) => {
			await tx
				.update(quotes)
				.set({
					userId: args.userId,
					sessionTokenHash: null,
				})
				.where(
					and(
						eq(quotes.id, args.quote.id),
						isNull(quotes.userId),
						eq(quotes.sessionTokenHash, sessionTokenHash)
					)
				);

			await tx
				.update(models)
				.set({
					uploadedByUserId: args.userId,
					uploadedByGuestId: null,
				})
				.where(
					and(eq(models.id, args.quote.modelId), eq(models.uploadedByGuestId, sessionTokenHash))
				);

			await tx
				.update(orders)
				.set({
					userId: args.userId,
				})
				.where(and(eq(orders.quoteId, args.quote.id), isNull(orders.userId)));
		})
	);
}

export async function requireOwnedQuoteForCheckout(
	quotePublicId: string,
	userId: string,
	sessionToken: string | null
) {
	const claimedQuote = await runLoggedDbOperation(
		logger,
		{ operation: "select", table: "quotes" },
		() =>
			db.query.quotes.findFirst({
				where: eq(quotes.publicId, quotePublicId),
				with: {
					model: {
						with: {
							blob: true,
						},
					},
				},
			})
	);

	if (!claimedQuote) {
		throw error(404, "Quote not found");
	}

	assertQuoteAvailableForCustomer(claimedQuote);

	if (claimedQuote.status !== "quoted") {
		throw redirect(303, resolve("/quotes/[quoteId]", { quoteId: claimedQuote.publicId }));
	}

	await claimQuoteForUser({
		quote: claimedQuote,
		userId,
		sessionToken,
	});

	const updatedQuote = await runLoggedDbOperation(
		logger,
		{ operation: "select", table: "quotes" },
		() =>
			db.query.quotes.findFirst({
				where: eq(quotes.id, claimedQuote.id),
				with: {
					model: {
						with: {
							blob: true,
						},
					},
				},
			})
	);

	if (!updatedQuote || updatedQuote.userId !== userId) {
		throw error(409, "Unable to claim quote");
	}

	return updatedQuote;
}

export async function createOrRedirectToManualReviewOrderForQuote(
	quotePublicId: string,
	user: { id: string; email: string; name: string },
	sessionToken: string | null,
	fulfillment?: OrderFulfillmentInput,
	options?: { logger?: typeof logger; requestId?: string }
) {
	const requestLogger = options?.logger ?? logger;
	const quote = await runLoggedDbOperation(
		requestLogger,
		{ operation: "select", table: "quotes" },
		() =>
			db.query.quotes.findFirst({
				where: eq(quotes.publicId, quotePublicId),
			})
	);

	if (!quote) {
		throw error(404, "Quote not found");
	}

	assertQuoteAvailableForCustomer(quote);

	await claimQuoteForUser({
		quote,
		userId: user.id,
		sessionToken,
	});

	const ownedQuote = await runLoggedDbOperation(
		requestLogger,
		{ operation: "select", table: "quotes" },
		() =>
			db.query.quotes.findFirst({
				where: eq(quotes.id, quote.id),
			})
	);

	if (!ownedQuote || ownedQuote.userId !== user.id) {
		throw error(409, "Unable to claim quote");
	}

	assertQuoteAvailableForCustomer(ownedQuote);

	if (ownedQuote.status !== "needs_review") {
		throw error(400, "Only manual-review quotes can be submitted for review.");
	}

	const resolvedFulfillment = resolveOrderFulfillment(ownedQuote, fulfillment);

	if (resolvedFulfillment?.fulfillmentMethod === "delivery" && resolvedFulfillment.address) {
		await assertValidDeliveryAddress(resolvedFulfillment.address);
	}

	const existingOrder = await runLoggedDbOperation(
		requestLogger,
		{ operation: "select", table: "orders" },
		() =>
			db.query.orders.findFirst({
				where: eq(orders.quoteId, ownedQuote.id),
			})
	);

	if (existingOrder) {
		redirect(303, resolve("/orders/[id]", { id: existingOrder.publicId }));
	}

	const insertedOrder = await runLoggedDbOperation(
		requestLogger,
		{ operation: "insert", table: "orders" },
		() =>
			insertWithPublicIdRetry({
				entityName: "order",
				generatePublicId: generateOrderPublicId,
				collisionMarkers: ["orders.public_id", "orders.publicId"],
				insert: (publicId) =>
					db
						.insert(orders)
						.values({
							publicId,
							userId: user.id,
							quoteId: ownedQuote.id,
							status: "pending_review",
							fulfillmentMethod: resolvedFulfillment?.fulfillmentMethod ?? "delivery",
							taxProvince: resolvedFulfillment?.address?.state_province ?? null,
							...mapShippingAddressToOrderColumns(resolvedFulfillment?.address),
						})
						.returning({ id: orders.id, publicId: orders.publicId }),
			})
	);

	await runLoggedDbOperation(requestLogger, { operation: "update", table: "quotes" }, () =>
		db
			.update(quotes)
			.set({
				checkoutStateJson: null,
			})
			.where(eq(quotes.id, ownedQuote.id))
	);

	const orderPublicId = insertedOrder[0].publicId;

	await createOrderRevision({
		orderId: insertedOrder[0].id,
		fileId: ownedQuote.modelId,
		uploadedByUserId: user.id,
		message: "Original uploaded model",
	});

	requestLogger.info(
		{
			requestId: options?.requestId,
			userId: user.id,
			orderId: insertedOrder[0].id,
			orderPublicId,
			quoteId: ownedQuote.id,
		},
		"quote.requires_manual_review"
	);
	await logAuditEvent({
		eventName: "quote.requires_manual_review",
		actorType: "user",
		actorUserId: user.id,
		targetUserId: user.id,
		quoteId: ownedQuote.id,
		orderId: insertedOrder[0].id,
		modelId: ownedQuote.modelId,
		severity: "warning",
		message: `Quote ${ownedQuote.publicId} was submitted for manual review.`,
		metadata: {
			process: "3d_printing",
			quantity: ownedQuote.quantity,
		},
		requestId: options?.requestId,
	});
	await logAuditEvent({
		eventName: "order.status_changed",
		actorType: "user",
		actorUserId: user.id,
		targetUserId: user.id,
		quoteId: ownedQuote.id,
		orderId: insertedOrder[0].id,
		modelId: ownedQuote.modelId,
		severity: "info",
		message: `Order ${orderPublicId} entered pending review.`,
		metadata: {
			oldStatus: null,
			newStatus: "pending_review",
		},
		requestId: options?.requestId,
	});

	redirect(303, resolve("/orders/[id]", { id: orderPublicId }));
}

export async function createOrRedirectToOrderForQuote(
	quotePublicId: string,
	user: { id: string; email: string; name: string },
	fulfillment?: OrderFulfillmentInput,
	options?: { logger?: typeof logger; requestId?: string }
) {
	const requestLogger = options?.logger ?? logger;
	const quote = await runLoggedDbOperation(
		requestLogger,
		{ operation: "select", table: "quotes" },
		() =>
			db.query.quotes.findFirst({
				where: eq(quotes.publicId, quotePublicId),
				with: {
					model: {
						with: {
							blob: true,
						},
					},
				},
			})
	);

	if (!quote) {
		throw error(404, "Quote not found");
	}

	assertQuoteAvailableForCustomer(quote);

	const existingOrder = await runLoggedDbOperation(
		requestLogger,
		{ operation: "select", table: "orders" },
		() =>
			db.query.orders.findFirst({
				where: eq(orders.quoteId, quote.id),
			})
	);

	if (existingOrder) {
		redirect(303, resolve("/orders/[id]", { id: existingOrder.publicId }));
	}

	if (quote.userId !== user.id) {
		throw error(403, "This quote does not belong to your account");
	}

	if (quote.status !== "quoted") {
		throw redirect(303, resolve("/quotes/[quoteId]", { quoteId: quote.publicId }));
	}

	const resolvedFulfillment = resolveOrderFulfillment(quote, fulfillment);

	const sliceResult = await runLoggedDbOperation(
		requestLogger,
		{ operation: "select", table: "slice_result" },
		() =>
			db.query.sliceResults.findFirst({
				where: eq(sliceResults.quoteId, quote.id),
				orderBy: [desc(sliceResults.createdAt), desc(sliceResults.id)],
			})
	);

	if (!sliceResult) {
		throw redirect(303, resolve("/quotes/[quoteId]", { quoteId: quote.publicId }));
	}

	let shippingSubtotalCents = 0;
	let shippingCurrency: string | null = null;
	let shippingCarrier: string | null = null;
	let shippingServiceLevel: string | null = null;
	let shippingRateToken: string | null = null;
	let shippingEstimatedDays: number | null = null;
	let shippingArrivesBy: string | null = null;
	let shippingSelectedAt: Date | null = null;
	const [quotePricingConfig, packingConfig, materialCatalog] = await Promise.all([
		getQuotePricingConfig(),
		getPackingConfig(),
		getMaterialCatalog(),
	]);

	if ((resolvedFulfillment?.fulfillmentMethod ?? "delivery") === "delivery") {
		if (!resolvedFulfillment?.address) {
			throw error(400, "A delivery address is required.");
		}

		await assertValidDeliveryAddress(resolvedFulfillment.address);

		if (!resolvedFulfillment.selectedRateObjectId) {
			throw error(400, "Select a delivery rate before submitting the order.");
		}

		const parcel = buildShippingParcel({
			analysisJson: quote.model.blob.analysisJson,
			unit: quote.unit,
			quantity: quote.quantity,
			modelId: quote.modelId,
			itemWeightGrams: sliceResult.filamentUsedGrams,
			packingConfig,
			boxes: packingConfig.boxes,
		});

		if (!parcel) {
			throw error(400, "Shipping is unavailable until we have parcel dimensions and weight.");
		}

		let selectedRate;
		try {
			selectedRate = await getShippoRate(resolvedFulfillment.selectedRateObjectId);
		} catch {
			throw error(
				400,
				"The selected delivery rate is no longer available. Please refresh rates and try again."
			);
		}

		shippingSubtotalCents = toCentsFromAmountString(selectedRate.amount);
		shippingCurrency = selectedRate.currency;
		shippingCarrier = selectedRate.provider;
		shippingServiceLevel = selectedRate.servicelevel.name ?? null;
		shippingRateToken = selectedRate.objectId;
		shippingEstimatedDays = selectedRate.estimatedDays ?? null;
		shippingArrivesBy = selectedRate.arrivesBy ?? null;
		shippingSelectedAt = new Date();
	}

	const pricingSnapshot = buildCalculatedOrderPricingSnapshot({
		volumeMm3: quote.model.blob.volumeMm3,
		unit: quote.unit,
		material: quote.material,
		infill: quote.infill,
		quantity: quote.quantity,
		sliceMetrics: {
			estimatedPrintTimeSeconds: sliceResult.estimatedPrintTimeSeconds,
			filamentUsedGrams: sliceResult.filamentUsedGrams,
		},
		pricingConfig: quotePricingConfig,
		materials: materialCatalog,
	});
	const taxLocation = getTaxLocationForFulfillment({
		fulfillmentMethod: resolvedFulfillment?.fulfillmentMethod ?? "delivery",
		countryCode: resolvedFulfillment?.address?.country_code ?? null,
		provinceCode: resolvedFulfillment?.address?.state_province ?? null,
	});
	const taxSummary = calculateTaxAmounts({
		subtotalAmount: pricingSnapshot.totalCents,
		shippingAmount: shippingSubtotalCents,
		countryCode: taxLocation.countryCode,
		provinceCode: taxLocation.provinceCode,
	});

	const estimate = await createWaveEstimateForOrder(
		user,
		buildWaveOrderLineItems({
			quantity: quote.quantity,
			subtotalAmountCents: taxSummary.subtotalAmount,
			shippingAmountCents: taxSummary.shippingAmount,
			taxAmountCents: taxSummary.taxAmount,
			taxProvince: taxSummary.taxProvince,
			modelFileName: quote.model.originalFileName,
		}),
		{
			logger: requestLogger,
			requestId: options?.requestId,
			userId: user.id,
			actorType: "user",
			actorUserId: user.id,
			targetUserId: user.id,
			quoteId: quote.id,
			orderId: undefined,
			modelId: quote.modelId,
			amountCents: taxSummary.totalAmount,
		}
	);

	const insertedOrder = await runLoggedDbOperation(
		requestLogger,
		{ operation: "insert", table: "orders" },
		() =>
			insertWithPublicIdRetry({
				entityName: "order",
				generatePublicId: generateOrderPublicId,
				collisionMarkers: ["orders.public_id", "orders.publicId"],
				insert: (publicId) =>
					db
						.insert(orders)
						.values({
							publicId,
							userId: quote.userId,
							quoteId: quote.id,
							waveEstimateId: estimate.id,
							waveEstimateViewUrl: estimate.viewUrl,
							fulfillmentMethod: resolvedFulfillment?.fulfillmentMethod ?? "delivery",
							...mapShippingAddressToOrderColumns(resolvedFulfillment?.address),
							shippingCarrier,
							shippingServiceLevel,
							shippingRateToken,
							shippingSubtotalCents,
							shippingCurrency,
							shippingEstimatedDays,
							shippingArrivesBy,
							shippingSelectedAt,
							subtotalAmount: taxSummary.subtotalAmount,
							shippingAmount: taxSummary.shippingAmount,
							taxAmount: taxSummary.taxAmount,
							taxRate: taxSummary.taxRate,
							totalAmount: taxSummary.totalAmount,
							taxProvince: taxSummary.taxProvince,
							pricingMode: pricingSnapshot.pricingMode,
							materialSubtotalCents: pricingSnapshot.materialSubtotalCents,
							productionSubtotalCents: pricingSnapshot.productionSubtotalCents,
							feesSubtotalCents: pricingSnapshot.feesSubtotalCents,
							totalCents: taxSummary.totalAmount,
							pricedAt: new Date(),
						})
						.returning({ id: orders.id, publicId: orders.publicId }),
			})
	);

	await runLoggedDbOperation(requestLogger, { operation: "update", table: "quotes" }, () =>
		db
			.update(quotes)
			.set({
				checkoutStateJson: null,
			})
			.where(eq(quotes.id, quote.id))
	);

	const orderPublicId = insertedOrder[0].publicId;

	const initialRevisionId = await createOrderRevision({
		orderId: insertedOrder[0].id,
		fileId: quote.modelId,
		uploadedByUserId: user.id,
		message: "Original uploaded model",
	});

	await runLoggedDbOperation(requestLogger, { operation: "update", table: "orders" }, () =>
		db
			.update(orders)
			.set({
				approvedRevisionId: initialRevisionId,
			})
			.where(eq(orders.id, insertedOrder[0].id))
	);

	requestLogger.info(
		{
			requestId: options?.requestId,
			userId: user.id,
			orderId: insertedOrder[0].id,
			quoteId: quote.id,
			material: quote.material,
			process: "3d_printing",
			quantity: quote.quantity,
			estimatedPriceCents: taxSummary.totalAmount,
		},
		"order.created"
	);
	await logAuditEvent({
		eventName: "quote.submitted",
		actorType: "user",
		actorUserId: user.id,
		targetUserId: user.id,
		quoteId: quote.id,
		orderId: insertedOrder[0].id,
		modelId: quote.modelId,
		severity: "info",
		message: `Quote ${quote.publicId} was submitted and converted into order ${orderPublicId}.`,
		metadata: {
			material: quote.material,
			quantity: quote.quantity,
			estimatedPriceCents: taxSummary.totalAmount,
		},
		requestId: options?.requestId,
	});
	await logAuditEvent({
		eventName: "order.status_changed",
		actorType: "user",
		actorUserId: user.id,
		targetUserId: user.id,
		quoteId: quote.id,
		orderId: insertedOrder[0].id,
		modelId: quote.modelId,
		severity: "info",
		message: `Order ${orderPublicId} entered the pending workflow.`,
		metadata: {
			oldStatus: null,
			newStatus: "pending",
		},
		requestId: options?.requestId,
	});

	redirect(303, resolve("/orders/[id]", { id: orderPublicId }));
}
