import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { auth } from "$lib/server/auth";
import {
	createOrRedirectToOrderForQuote,
	requireOwnedQuoteForCheckout,
} from "$lib/server/quote/checkout";
import { getQuoteSessionToken } from "$lib/server/quote/session";
import { limitedJson, checkoutLimiter } from "$lib/server/security/rateLimit";
import { sameOriginJsonGuard } from "$lib/server/security/request";

export const POST: RequestHandler = async (event) => {
	const originError = sameOriginJsonGuard(event);
	if (originError) {
		return originError;
	}

	const limitedResponse = await limitedJson(event, checkoutLimiter, undefined, {
		limiterName: "checkout",
		action: "checkout_create_order",
	});
	if (limitedResponse) {
		return limitedResponse;
	}

	const session = await auth.api.getSession({
		headers: event.request.headers,
	});

	if (!session?.user?.id) {
		throw error(401, "Unauthenticated");
	}

	if (!event.params.quoteId) {
		throw error(400, "Invalid quote id");
	}

	const quotePublicId = event.params.quoteId.trim();
	const sessionToken = getQuoteSessionToken(event.cookies);

	await requireOwnedQuoteForCheckout(quotePublicId, session.user.id, sessionToken);
	await createOrRedirectToOrderForQuote(quotePublicId, session.user, undefined, {
		logger: event.locals.logger,
		requestId: event.locals.requestId,
	});

	throw error(500, "Unexpected checkout flow");
};
