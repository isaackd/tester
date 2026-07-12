import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { desc, eq } from "drizzle-orm";
import { auth } from "$lib/server/auth";
import { db } from "$lib/server/db";
import { quotes, sliceJobs, sliceResults } from "$lib/server/db/schema";
import { isQuoteHiddenFromCustomer } from "$lib/server/quote/access";
import { getQuoteSessionToken, hashQuoteSessionToken } from "$lib/server/quote/session";
import { buildQuotePricingResult, getQuoteProgressLabel } from "$lib/server/quote/status";
import { getMaterialCatalog } from "$lib/server/materialConfigStore";
import { getQuotePricingConfig } from "$lib/server/quotePricingConfig";

export const GET: RequestHandler = async (event) => {
	const quotePublicId = event.params.id.trim();

	if (!quotePublicId) {
		return json({ success: false, error: "Invalid quote id." }, { status: 400 });
	}

	const session = await auth.api.getSession({
		headers: event.request.headers,
	});
	const userId = session?.user?.id ?? null;
	const sessionToken = userId ? null : getQuoteSessionToken(event.cookies);
	const sessionTokenHash = sessionToken ? hashQuoteSessionToken(sessionToken) : null;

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
		return json({ success: false, error: "Quote not found." }, { status: 404 });
	}

	if (isQuoteHiddenFromCustomer(quote)) {
		return json({ success: false, error: "Quote not found." }, { status: 404 });
	}

	const canAccess =
		(userId && quote.userId === userId) ||
		(!quote.userId &&
			quote.sessionTokenHash &&
			sessionTokenHash &&
			quote.sessionTokenHash === sessionTokenHash);

	if (!canAccess) {
		return json({ success: false, error: "Quote not found." }, { status: 404 });
	}

	const [latestJob, latestResult] = await Promise.all([
		db.query.sliceJobs.findFirst({
			where: eq(sliceJobs.quoteId, quote.id),
			orderBy: [desc(sliceJobs.createdAt), desc(sliceJobs.id)],
		}),
		db.query.sliceResults.findFirst({
			where: eq(sliceResults.quoteId, quote.id),
			orderBy: [desc(sliceResults.createdAt), desc(sliceResults.id)],
		}),
	]);
	const [quotePricingConfig, materialCatalog] = await Promise.all([
		getQuotePricingConfig(),
		getMaterialCatalog(),
	]);

	const pricing =
		quote.status === "quoted"
			? buildQuotePricingResult({
					volumeMm3: quote.model.blob.volumeMm3,
					unit: quote.unit,
					material: quote.material,
					infill: quote.infill,
					quantity: quote.quantity,
					sliceMetrics: latestResult
						? {
								estimatedPrintTimeSeconds: latestResult.estimatedPrintTimeSeconds,
								filamentUsedGrams: latestResult.filamentUsedGrams,
							}
						: undefined,
					pricingConfig: quotePricingConfig,
					materials: materialCatalog,
				})
			: null;

	return json({
		success: true,
		quoteId: quote.publicId,
		status: quote.status,
		progressLabel: getQuoteProgressLabel(quote.status),
		reviewMessage:
			quote.status === "needs_review" || quote.status === "failed" ? quote.statusMessage : null,
		errorMessage: latestJob?.lastError ?? null,
		result:
			quote.status === "quoted"
				? {
						pricing,
						quote: {
							material: quote.material,
							finish: quote.finish,
							quantity: quote.quantity,
							unit: quote.unit,
						},
					}
				: null,
	});
};
