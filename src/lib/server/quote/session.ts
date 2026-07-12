import { createHash, randomUUID } from "crypto";
import type { Cookies } from "@sveltejs/kit";

export const QUOTE_SESSION_COOKIE = "protomass_quote_session";

const cookieOptions = {
	httpOnly: true,
	path: "/",
	sameSite: "lax" as const,
	secure: process.env.NODE_ENV === "production",
	maxAge: 60 * 60 * 24 * 30,
};

export function getQuoteSessionToken(cookies: Cookies) {
	return cookies.get(QUOTE_SESSION_COOKIE) ?? null;
}

export function getOrCreateQuoteSessionToken(cookies: Cookies) {
	const existing = getQuoteSessionToken(cookies);

	if (existing) {
		return existing;
	}

	const created = randomUUID();
	cookies.set(QUOTE_SESSION_COOKIE, created, cookieOptions);
	return created;
}

export function hashQuoteSessionToken(token: string) {
	return createHash("sha256").update(token).digest("hex");
}
