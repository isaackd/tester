import type { RequestEvent } from "@sveltejs/kit";
import { auth } from "$lib/server/auth";
import {
	getOrCreateQuoteSessionToken,
	getQuoteSessionToken,
	hashQuoteSessionToken,
} from "$lib/server/quote/session";

export async function getQuoteAccessContext(
	event: Pick<RequestEvent, "request" | "cookies">,
	options?: { createGuestSession?: boolean }
) {
	const session = await auth.api.getSession({
		headers: event.request.headers,
	});
	const userId = session?.user?.id ?? null;
	const sessionToken = options?.createGuestSession
		? getOrCreateQuoteSessionToken(event.cookies)
		: getQuoteSessionToken(event.cookies);

	return {
		session,
		userId,
		sessionTokenHash: sessionToken ? hashQuoteSessionToken(sessionToken) : null,
		sessionToken,
	};
}

export function canAccessQuote(
	quote: {
		userId?: string | null;
		sessionTokenHash?: string | null;
	},
	context: {
		userId: string | null;
		sessionTokenHash: string | null;
	}
) {
	return (
		(Boolean(context.userId) && quote.userId === context.userId) ||
		(!quote.userId &&
			Boolean(quote.sessionTokenHash) &&
			Boolean(context.sessionTokenHash) &&
			quote.sessionTokenHash === context.sessionTokenHash)
	);
}

export function isQuoteHiddenFromCustomer(quote: { hiddenFromDashboard?: boolean | null }) {
	return quote.hiddenFromDashboard === true;
}
