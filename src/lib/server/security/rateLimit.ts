import { RetryAfterRateLimiter } from "sveltekit-rate-limiter/server";
import { fail, json } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { getClientIp, getUserAgent } from "$lib/server/logger";

export const uploadLimiter = new RetryAfterRateLimiter({
	IPUA: [
		[3, "2m"],
		[8, "10m"],
	],
	IP: [
		[6, "2m"],
		[18, "10m"],
	],
});

export const quoteLimiter = new RetryAfterRateLimiter({
	IPUA: [
		[10, "5m"],
		[40, "30m"],
	],
	IP: [
		[20, "5m"],
		[75, "30m"],
	],
});

export const slicePreviewLimiter = new RetryAfterRateLimiter({
	IPUA: [
		[20, "5m"],
		[80, "30m"],
	],
	IP: [
		[40, "5m"],
		[160, "30m"],
	],
});

export const quoteUpdateLimiter = new RetryAfterRateLimiter({
	IPUA: [
		[30, "5m"],
		[120, "30m"],
	],
	IP: [
		[60, "5m"],
		[240, "30m"],
	],
});

export const contactLimiter = new RetryAfterRateLimiter({
	IPUA: [
		[3, "10m"],
		[6, "h"],
	],
	IP: [
		[4, "10m"],
		[10, "h"],
	],
});

export const checkoutLimiter = new RetryAfterRateLimiter({
	IPUA: [
		[4, "5m"],
		[10, "h"],
	],
	IP: [
		[6, "5m"],
		[15, "h"],
	],
});

export const passwordResetLimiter = new RetryAfterRateLimiter({
	IPUA: [
		[3, "10m"],
		[6, "h"],
	],
	IP: [
		[4, "10m"],
		[10, "h"],
	],
});

export const fileReadLimiter = new RetryAfterRateLimiter({
	IPUA: [
		[60, "m"],
		[500, "h"],
	],
	IP: [
		[120, "m"],
		[1000, "h"],
	],
});

function shouldBypassRateLimit(event: RequestEvent) {
	return event.locals.user?.isAdmin === true;
}

export async function limitedJson(
	event: RequestEvent,
	limiter: RetryAfterRateLimiter,
	message = "Too many requests. Please try again later.",
	options?: { limiterName?: string; action?: string }
) {
	if (shouldBypassRateLimit(event)) {
		event.locals.logger?.debug(
			{
				requestId: event.locals.requestId,
				userId: event.locals.session?.userId,
				limiter: options?.limiterName,
				action: options?.action,
			},
			"security.rate_limit.bypassed"
		);
		return null;
	}

	const status = await limiter.check(event);
	if (!status.limited) {
		return null;
	}

	event.locals.logger?.warn(
		{
			requestId: event.locals.requestId,
			userId: event.locals.session?.userId,
			limiter: options?.limiterName,
			action: options?.action,
			method: event.request.method,
			path: event.url.pathname,
			routeId: event.route.id ?? undefined,
			ip: getClientIp(event),
			userAgent: getUserAgent(event),
			retryAfterSeconds: status.retryAfter,
		},
		"security.rate_limit.triggered"
	);

	return json(
		{ success: false, error: message },
		{
			status: 429,
			headers: { "Retry-After": status.retryAfter.toString() },
		}
	);
}

export async function limitedActionFailure(
	event: RequestEvent,
	limiter: RetryAfterRateLimiter,
	data: Record<string, unknown>,
	message = "Too many requests. Please try again later.",
	options?: { limiterName?: string; action?: string }
) {
	if (shouldBypassRateLimit(event)) {
		event.locals.logger?.debug(
			{
				requestId: event.locals.requestId,
				userId: event.locals.session?.userId,
				limiter: options?.limiterName,
				action: options?.action,
			},
			"security.rate_limit.bypassed"
		);
		return null;
	}

	const status = await limiter.check(event);
	if (!status.limited) {
		return null;
	}

	event.locals.logger?.warn(
		{
			requestId: event.locals.requestId,
			userId: event.locals.session?.userId,
			limiter: options?.limiterName,
			action: options?.action,
			method: event.request.method,
			path: event.url.pathname,
			routeId: event.route.id ?? undefined,
			ip: getClientIp(event),
			userAgent: getUserAgent(event),
			retryAfterSeconds: status.retryAfter,
		},
		"security.rate_limit.triggered"
	);

	return fail(429, {
		...data,
		error: message,
		retryAfter: status.retryAfter,
	});
}
