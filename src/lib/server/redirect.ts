export function sanitizeLocalRedirectTarget(value: string | null | undefined, fallback = "/") {
	if (!value) {
		return fallback;
	}

	const trimmed = value.trim();
	if (!trimmed || trimmed.startsWith("//")) {
		return fallback;
	}

	if (!trimmed.startsWith("/")) {
		return fallback;
	}

	try {
		const parsed = new URL(trimmed, "http://localhost");
		return parsed.origin === "http://localhost"
			? `${parsed.pathname}${parsed.search}${parsed.hash}`
			: fallback;
	} catch {
		return fallback;
	}
}

const QUOTE_REDIRECT_PATTERN = /^\/quotes\/(Q-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6})(?:\/)?$/;

export function getQuotePublicIdFromRedirectTarget(value: string | null | undefined) {
	const target = sanitizeLocalRedirectTarget(value);
	return target.match(QUOTE_REDIRECT_PATTERN)?.[1] ?? null;
}

export function buildAuthContinuePath(redirectTarget: string) {
	const target = sanitizeLocalRedirectTarget(redirectTarget);
	return `/auth/continue?redirect=${encodeURIComponent(target)}`;
}
