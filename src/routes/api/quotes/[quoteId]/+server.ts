import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "$lib/server/db";
import { orders, quotes, sliceResults } from "$lib/server/db/schema";
import {
	canAccessQuote,
	getQuoteAccessContext,
	isQuoteHiddenFromCustomer,
} from "$lib/server/quote/access";
import { resolveQuoteLifecycle } from "$lib/server/quote/lifecycle";
import { getMaterialCatalog } from "$lib/server/materialConfigStore";
import { getQuotePricingConfig } from "$lib/server/quotePricingConfig";
import { limitedJson, quoteUpdateLimiter } from "$lib/server/security/rateLimit";
import { contentLengthExceeds, sameOriginJsonGuard } from "$lib/server/security/request";

const updateQuoteSchema = z.object({
	quantity: z.number().int().positive(),
	notes: z
		.string()
		.max(1000)
		.nullish()
		.transform((value) => {
			const trimmed = value?.trim();
			return trimmed ? trimmed : null;
		}),
});

export const PATCH: RequestHandler = async (event) => {
	const originError = sameOriginJsonGuard(event);
	if (originError) {
		return originError;
	}

	const limitedResponse = await limitedJson(event, quoteUpdateLimiter, undefined, {
		limiterName: "quote_update",
		action: "quote_update",
	});
	if (limitedResponse) {
		return limitedResponse;
	}

	if (contentLengthExceeds(event.request, 16 * 1024)) {
		return json({ success: false, error: "Request body is too large." }, { status: 413 });
	}

	const quotePublicId = event.params.quoteId.trim();
	if (!quotePublicId) {
		return json({ success: false, error: "Invalid quote id." }, { status: 400 });
	}

	try {
		const body = await event.request.json();
		const parsed = updateQuoteSchema.parse(body);
		const access = await getQuoteAccessContext(event);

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

		if (!quote || !canAccessQuote(quote, access)) {
			return json({ success: false, error: "Quote not found." }, { status: 404 });
		}

		if (isQuoteHiddenFromCustomer(quote)) {
			return json({ success: false, error: "Quote not found." }, { status: 404 });
		}

		const attachedOrder = await db.query.orders.findFirst({
			where: eq(orders.quoteId, quote.id),
			columns: { id: true },
		});
		if (attachedOrder) {
			return json(
				{ success: false, error: "This quote has already been submitted." },
				{ status: 409 }
			);
		}

		const latestResult = await db.query.sliceResults.findFirst({
			where: eq(sliceResults.quoteId, quote.id),
			orderBy: [desc(sliceResults.createdAt), desc(sliceResults.id)],
		});

		const [quotePricingConfig, materialCatalog] = await Promise.all([
			getQuotePricingConfig(),
			getMaterialCatalog(),
		]);
		const lifecycle = resolveQuoteLifecycle({
			volumeMm3: quote.model.blob.volumeMm3,
			unit: quote.unit,
			material: quote.material,
			infill: quote.infill,
			quantity: parsed.quantity,
			notes: parsed.notes,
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

		await db
			.update(quotes)
			.set({
				quantity: parsed.quantity,
				notes: parsed.notes,
				status: lifecycle.status,
				statusMessage: lifecycle.statusMessage,
			})
			.where(eq(quotes.id, quote.id));

		return json({
			success: true,
			quoteId: quote.publicId,
			status: lifecycle.status,
			reviewMessage: lifecycle.statusMessage,
			pricing: lifecycle.pricing,
			quote: {
				quantity: parsed.quantity,
				notes: parsed.notes,
			},
		});
	} catch (error) {
		if (error instanceof z.ZodError) {
			return json(
				{ success: false, error: "Invalid request data", details: error.issues },
				{ status: 400 }
			);
		}

		return json({ success: false, error: "Failed to update quote" }, { status: 500 });
	}
};
