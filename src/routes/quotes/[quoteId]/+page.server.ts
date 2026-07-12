import { error, fail, isHttpError, redirect, type RequestEvent } from "@sveltejs/kit";
import { resolve } from "$app/paths";
import { desc, eq } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { auth } from "$lib/server/auth";
import { db } from "$lib/server/db";
import { orders, quotes, sliceResults } from "$lib/server/db/schema";
import { selectBestPackingBox } from "$lib/server/packing";
import { getPackingConfig } from "$lib/server/packingConfigStore";
import { getMaterialCatalog, getMaterialConfig } from "$lib/server/materialConfigStore";
import {
	canAccessQuote,
	getQuoteAccessContext,
	isQuoteHiddenFromCustomer,
} from "$lib/server/quote/access";
import {
	createOrRedirectToManualReviewOrderForQuote,
	createOrRedirectToOrderForQuote,
	requireOwnedQuoteForCheckout,
} from "$lib/server/quote/checkout";
import {
	parseOrderFulfillmentFields,
	parseStoredOrderFulfillment,
	serializeOrderFulfillment,
} from "$lib/server/quote/fulfillment";
import { resolveQuoteLifecycle } from "$lib/server/quote/lifecycle";
import { getQuotePricingConfig } from "$lib/server/quotePricingConfig";
import { getQuoteSessionToken } from "$lib/server/quote/session";
import { limitedActionFailure, quoteLimiter } from "$lib/server/security/rateLimit";
import { pickupAddress } from "$lib/shipping/addressOptions";
import { unitScale } from "$lib/quotePricing";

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

async function saveQuoteCheckoutState(quoteId: number, fulfillmentJson: string | null) {
	await db
		.update(quotes)
		.set({
			checkoutStateJson: fulfillmentJson,
		})
		.where(eq(quotes.id, quoteId));
}

async function getAccessibleQuoteForCheckout(event: RequestEvent, quotePublicId: string) {
	const access = await getQuoteAccessContext(event);
	const quote = await db.query.quotes.findFirst({
		where: eq(quotes.publicId, quotePublicId),
		columns: {
			id: true,
			publicId: true,
			userId: true,
			sessionTokenHash: true,
		},
	});

	if (!quote || !canAccessQuote(quote, access)) {
		throw error(404, "Quote not found");
	}

	const attachedOrder = await db.query.orders.findFirst({
		where: eq(orders.quoteId, quote.id),
		columns: {
			publicId: true,
			userId: true,
		},
	});

	if (!attachedOrder) {
		return quote;
	}

	const canAccessAttachedOrder =
		Boolean(access.session?.user?.isAdmin) ||
		(Boolean(access.session?.user?.id) && attachedOrder.userId === access.session?.user?.id);

	if (!canAccessAttachedOrder) {
		throw error(404, "Quote not found");
	}

	throw redirect(303, resolve("/orders/[id]", { id: attachedOrder.publicId }));
}

export const load: PageServerLoad = async (event) => {
	const quotePublicId = event.params.quoteId.trim();

	if (!quotePublicId) {
		throw error(400, "Invalid quote id");
	}

	const access = await getQuoteAccessContext(event);
	const userId = access.userId;

	const quote = await db.query.quotes.findFirst({
		where: eq(quotes.publicId, quotePublicId),
		with: {
			model: {
				with: {
					blob: true,
				},
			},
		},
	});

	if (!quote) {
		throw error(404, "Quote not found");
	}

	if (!canAccessQuote(quote, access)) {
		throw error(404, "Quote not found");
	}

	if (isQuoteHiddenFromCustomer(quote)) {
		throw redirect(303, "/dashboard");
	}

	const attachedOrder = await db.query.orders.findFirst({
		where: eq(orders.quoteId, quote.id),
	});

	if (attachedOrder) {
		const canAccessAttachedOrder =
			Boolean(access.session?.user?.isAdmin) ||
			(Boolean(access.session?.user?.id) && attachedOrder.userId === access.session?.user?.id);

		if (!canAccessAttachedOrder) {
			throw error(404, "Quote not found");
		}

		throw redirect(303, resolve("/orders/[id]", { id: attachedOrder.publicId }));
	}

	const latestResult = await db.query.sliceResults.findFirst({
		where: eq(sliceResults.quoteId, quote.id),
		orderBy: [desc(sliceResults.createdAt), desc(sliceResults.id)],
	});
	const [quotePricingConfig, packingConfig, materialCatalog, materialConfig] = await Promise.all([
		getQuotePricingConfig(),
		getPackingConfig(),
		getMaterialCatalog(),
		getMaterialConfig(),
	]);

	const lifecycle = resolveQuoteLifecycle({
		volumeMm3: quote.model.blob.volumeMm3,
		unit: quote.unit,
		material: quote.material,
		infill: quote.infill,
		quantity: quote.quantity,
		notes: quote.notes,
		sliceMetrics: latestResult
			? {
					estimatedPrintTimeSeconds: latestResult.estimatedPrintTimeSeconds,
					filamentUsedGrams: latestResult.filamentUsedGrams,
				}
			: null,
		manualRequested: quote.status === "needs_review" && !latestResult,
		fallbackStatusMessage: quote.statusMessage,
		pricingConfig: quotePricingConfig,
		materials: materialCatalog,
	});

	const itemDimensionsMm = parsePackingDimensionsMm(quote.model.blob.analysisJson, quote.unit);
	const itemWeightGrams = latestResult?.filamentUsedGrams ?? null;
	const packingSelection =
		itemDimensionsMm && itemWeightGrams != null
			? selectBestPackingBox({
					boxes: packingConfig.boxes,
					packingConfig,
					items: [
						{
							id: quote.model.id,
							width: itemDimensionsMm.widthMm,
							height: itemDimensionsMm.heightMm,
							depth: itemDimensionsMm.depthMm,
							quantity: quote.quantity,
							weightGrams: itemWeightGrams,
						},
					],
				})
			: null;
	const bestPackingOption = packingSelection?.bestOption ?? null;
	const savedFulfillment = parseStoredOrderFulfillment(quote.checkoutStateJson);

	return {
		quote: {
			publicId: quote.publicId,
			status: lifecycle.status,
			unit: quote.unit,
			material: quote.material,
			finish: quote.finish,
			notes: quote.notes,
			quantity: quote.quantity,
			infill: quote.infill,
			model: {
				id: quote.model.id,
				originalFileName: quote.model.originalFileName,
				volumeMm3: quote.model.blob.volumeMm3,
				analysisJson: quote.model.blob.analysisJson,
			},
		},
		pricing: lifecycle.pricing,
		shipping: {
			pickupAddress,
			parcel:
				bestPackingOption && itemWeightGrams != null
					? {
							length: Number((bestPackingOption.box.widthMm / 10).toFixed(1)),
							width: Number((bestPackingOption.box.depthMm / 10).toFixed(1)),
							height: Number((bestPackingOption.box.heightMm / 10).toFixed(1)),
							weight: Number((bestPackingOption.totalPackedWeightGrams / 1000).toFixed(2)),
							distance_unit: "cm" as const,
							mass_unit: "kg" as const,
						}
					: null,
			quoteQuantity: quote.quantity,
		},
		reviewMessage: lifecycle.statusMessage,
		signInPath: `/signup?redirect=${encodeURIComponent(`/quotes/${quote.publicId}`)}`,
		savedFulfillment,
		isSignedIn: Boolean(userId),
		materialConfig,
	};
};

export const actions: Actions = {
	submitOrder: async (event) => {
		const quotePublicId = event.params.quoteId.trim();

		if (!quotePublicId) {
			throw error(400, "Invalid quote id");
		}

		const formData = await event.request.formData();
		const parsedFulfillment = parseOrderFulfillmentFields(formData, {
			requireDeliveryAddress: true,
			requireSelectedRate: true,
		});

		if (!parsedFulfillment.success) {
			return fail(400, {
				error: parsedFulfillment.error,
			});
		}

		const session = await auth.api.getSession({
			headers: event.request.headers,
		});

		if (!session?.user?.id) {
			const quote = await getAccessibleQuoteForCheckout(event, quotePublicId);
			await saveQuoteCheckoutState(quote.id, serializeOrderFulfillment(parsedFulfillment.data));
			throw redirect(303, `/signup?redirect=${encodeURIComponent(`/quotes/${quotePublicId}`)}`);
		}

		const sessionToken = getQuoteSessionToken(event.cookies);

		await requireOwnedQuoteForCheckout(quotePublicId, session.user.id, sessionToken);
		await createOrRedirectToOrderForQuote(quotePublicId, session.user, parsedFulfillment.data, {
			logger: event.locals.logger,
			requestId: event.locals.requestId,
		});

		return fail(500, {
			error: "Unexpected checkout flow.",
		});
	},
	submitReview: async (event) => {
		const limitedResponse = await limitedActionFailure(event, quoteLimiter, {}, undefined, {
			limiterName: "quote",
			action: "quote_submit_manual_review",
		});
		if (limitedResponse) {
			return limitedResponse;
		}

		const quotePublicId = event.params.quoteId.trim();

		if (!quotePublicId) {
			throw error(400, "Invalid quote id");
		}

		const formData = await event.request.formData();
		const parsedFulfillment = parseOrderFulfillmentFields(formData, {
			requireDeliveryAddress: false,
			requireSelectedRate: false,
		});

		if (!parsedFulfillment.success) {
			return fail(400, {
				error: parsedFulfillment.error,
			});
		}

		const session = await auth.api.getSession({
			headers: event.request.headers,
		});

		if (!session?.user?.id) {
			const quote = await getAccessibleQuoteForCheckout(event, quotePublicId);
			await saveQuoteCheckoutState(quote.id, serializeOrderFulfillment(parsedFulfillment.data));
			throw redirect(303, `/signup?redirect=${encodeURIComponent(`/quotes/${quotePublicId}`)}`);
		}

		const sessionToken = getQuoteSessionToken(event.cookies);

		try {
			await createOrRedirectToManualReviewOrderForQuote(
				quotePublicId,
				session.user,
				sessionToken,
				parsedFulfillment.data,
				{
					logger: event.locals.logger,
					requestId: event.locals.requestId,
				}
			);
		} catch (cause) {
			if (isHttpError(cause) && cause.status >= 400 && cause.status < 500) {
				return fail(cause.status, {
					error: cause.body.message,
				});
			}

			throw cause;
		}

		return fail(500, {
			error: "Unexpected manual review flow.",
		});
	},
};
