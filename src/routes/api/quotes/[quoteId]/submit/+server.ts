import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { auth } from "$lib/server/auth";
import { createOrRedirectToManualReviewOrderForQuote } from "$lib/server/quote/checkout";
import { getQuoteSessionToken } from "$lib/server/quote/session";
import { limitedJson, quoteLimiter } from "$lib/server/security/rateLimit";
import { sameOriginJsonGuard } from "$lib/server/security/request";

export const POST: RequestHandler = async (event) => {
	const originError = sameOriginJsonGuard(event);
	if (originError) {
		return originError;
	}

	const limitedResponse = await limitedJson(event, quoteLimiter, undefined, {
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

	const session = await auth.api.getSession({
		headers: event.request.headers,
	});

	if (!session?.user?.id) {
		throw error(401, "Unauthenticated");
	}

	const sessionToken = getQuoteSessionToken(event.cookies);

	await createOrRedirectToManualReviewOrderForQuote(
		quotePublicId,
		session.user,
		sessionToken,
		undefined,
		{
			logger: event.locals.logger,
			requestId: event.locals.requestId,
		}
	);

	throw error(500, "Unexpected manual review submission flow");
};
