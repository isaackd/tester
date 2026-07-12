import { auth } from "$lib/server/auth"; // path to your auth file
import { verifyRequiredConfigOnStartup } from "$lib/server/config/startup";
import {
	createRequestId,
	createRequestLogger,
	getClientIp,
	getContentLength,
	getUserAgent,
	hashValue,
	logger,
	normalizeEmail,
} from "$lib/server/logger";
import { svelteKitHandler } from "better-auth/svelte-kit";
import { isHttpError } from "@sveltejs/kit";
import type { Handle, HandleServerError } from "@sveltejs/kit";
import { building } from "$app/environment";

await verifyRequiredConfigOnStartup();

export const handle: Handle = async ({ event, resolve }) => {
	const startedAt = Date.now();
	const requestId = createRequestId();

	event.locals.requestId = requestId;
	event.locals.logger = createRequestLogger(logger, requestId);

	const session = await auth.api.getSession({
		headers: event.request.headers,
	});

	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user;
		event.locals.logger = createRequestLogger(logger, requestId, session.user.id);
	}

	const response = await svelteKitHandler({ event, resolve, auth, building });
	response.headers.set("X-Content-Type-Options", "nosniff");
	response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
	response.headers.set("X-Frame-Options", "DENY");
	response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

	const path = event.url.pathname;
	const method = event.request.method;
	const status = response.status;
	const userId = session?.user.id ?? event.locals.session?.userId;
	const routeId = event.route.id ?? undefined;

	event.locals.logger.info(
		{
			requestId,
			method,
			path,
			routeId,
			status,
			durationMs: Date.now() - startedAt,
			userId,
			ip: getClientIp(event),
			userAgent: getUserAgent(event),
			contentLength: getContentLength(response.headers),
		},
		"request.completed"
	);

	logAuthLifecycle(event, response.status);

	return response;
};

export const handleError: HandleServerError = ({ error, event }) => {
	const requestId = event.locals.requestId ?? createRequestId();
	const requestLogger = event.locals.logger ?? logger;

	if (isHttpError(error, 404)) {
		requestLogger.info(
			{
				requestId,
				userId: event.locals.session?.userId,
				method: event.request.method,
				path: event.url.pathname,
				routeId: event.route.id ?? undefined,
				status: 404,
			},
			"request.not_found"
		);

		return {
			message: "Not Found",
		};
	}

	requestLogger.error(
		{
			err: error,
			requestId,
			userId: event.locals.session?.userId,
			method: event.request.method,
			path: event.url.pathname,
			routeId: event.route.id ?? undefined,
		},
		"app.unexpected_error"
	);

	return {
		message: "Internal Error",
	};
};

function logAuthLifecycle(event: Parameters<Handle>[0]["event"], status: number) {
	const path = event.url.pathname;
	if (!path.startsWith("/api/auth/")) {
		return;
	}

	const authLogger = event.locals.logger ?? logger;
	const payload = {
		requestId: event.locals.requestId,
		userId: event.locals.session?.userId,
		ip: getClientIp(event),
		userAgent: getUserAgent(event),
		provider: getAuthProvider(path),
		emailHash: hashValue(normalizeEmail(event.url.searchParams.get("email")) ?? undefined),
		reason: status >= 400 ? `http_${status}` : undefined,
	};

	if (path.includes("/sign-in")) {
		if (status >= 400) {
			authLogger.warn(payload, "auth.sign_in.failed");
		} else {
			authLogger.info(payload, "auth.sign_in.success");
		}
		return;
	}

	if (path.includes("/sign-out")) {
		if (status < 400) {
			authLogger.info(payload, "auth.sign_out.success");
		}
		return;
	}

	if (path.includes("/sign-up")) {
		if (status < 400) {
			authLogger.info(payload, "auth.sign_up.success");
		}
		return;
	}

	if (path.includes("/callback/")) {
		if (status >= 400) {
			authLogger.warn(payload, "auth.oauth.failed");
		}
	}
}

function getAuthProvider(pathname: string) {
	const match = pathname.match(/\/(?:callback|social)\/([^/]+)/);
	return match?.[1];
}
