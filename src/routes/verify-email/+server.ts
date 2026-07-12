import { auth } from "$lib/server/auth";
import { env } from "$lib/server/env";
import { getClientIp, getUserAgent, logger } from "$lib/server/logger";

export async function GET(event) {
	const url = new URL(`${env.BETTER_AUTH_BASE_URL}/api/auth/verify-email`);
	url.search = event.url.search;

	const response = await auth.handler(
		new Request(url, {
			method: "GET",
			headers: event.request.headers,
		})
	);

	if (response.status < 400) {
		(event.locals.logger ?? logger).info(
			{
				requestId: event.locals.requestId,
				userId: event.locals.session?.userId,
				ip: getClientIp(event),
				userAgent: getUserAgent(event),
			},
			"auth.email_verification.completed"
		);
	}

	return response;
}
