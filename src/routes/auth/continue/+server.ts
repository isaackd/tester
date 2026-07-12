import { error, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { RequestHandler } from "./$types";
import { db } from "$lib/server/db";
import { quotes } from "$lib/server/db/schema";
import {
	getQuotePublicIdFromRedirectTarget,
	sanitizeLocalRedirectTarget,
} from "$lib/server/redirect";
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
import { getQuoteSessionToken } from "$lib/server/quote/session";

export const GET: RequestHandler = async (event) => {
	const redirectTarget = sanitizeLocalRedirectTarget(event.url.searchParams.get("redirect"));
	const quotePublicId = getQuotePublicIdFromRedirectTarget(redirectTarget);
	const access = await getQuoteAccessContext(event);

	if (!access.session?.user?.id) {
		throw redirect(303, `/login?redirect=${encodeURIComponent(redirectTarget)}`);
	}

	if (!quotePublicId) {
		throw redirect(303, redirectTarget);
	}

	const quote = await db.query.quotes.findFirst({
		where: eq(quotes.publicId, quotePublicId),
		columns: {
			publicId: true,
			userId: true,
			sessionTokenHash: true,
			status: true,
			hiddenFromDashboard: true,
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

	const sessionToken = getQuoteSessionToken(event.cookies);

	if (quote.status === "needs_review") {
		await createOrRedirectToManualReviewOrderForQuote(
			quotePublicId,
			access.session.user,
			sessionToken,
			undefined,
			{
				logger: event.locals.logger,
				requestId: event.locals.requestId,
			}
		);
	}

	await requireOwnedQuoteForCheckout(quotePublicId, access.session.user.id, sessionToken);
	await createOrRedirectToOrderForQuote(quotePublicId, access.session.user, undefined, {
		logger: event.locals.logger,
		requestId: event.locals.requestId,
	});

	throw redirect(303, redirectTarget);
};
