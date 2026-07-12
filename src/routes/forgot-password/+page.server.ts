import { auth, requireGuestPageAccess } from "$lib/server/auth";
import { db } from "$lib/server/db";
import { account, user } from "$lib/server/db/authSchema";
import { getClientIp, getUserAgent, hashValue, normalizeEmail } from "$lib/server/logger";
import { passwordResetLimiter, limitedActionFailure } from "$lib/server/security/rateLimit";
import { isTrustedSameOriginRequest } from "$lib/server/security/request";
import { and, eq, isNotNull } from "drizzle-orm";
import { fail } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { z } from "zod";

const forgotPasswordSchema = z.object({
	email: z.email("Please enter a valid email address."),
});

export const load: PageServerLoad = async ({ request }) => {
	requireGuestPageAccess(
		await auth.api.getSession({
			headers: request.headers,
		})
	);
};

export const actions: Actions = {
	default: async (event) => {
		const logger = event.locals.logger;
		requireGuestPageAccess(
			await auth.api.getSession({
				headers: event.request.headers,
			})
		);

		if (!isTrustedSameOriginRequest(event)) {
			return fail(403, {
				success: false,
				error: "Cross-origin requests are not allowed.",
			});
		}

		const limitedResponse = await limitedActionFailure(
			event,
			passwordResetLimiter,
			{ success: false },
			"Too many reset requests from this connection. Please try again later.",
			{
				limiterName: "password_reset",
				action: "auth_password_reset_request",
			}
		);
		if (limitedResponse) {
			return limitedResponse;
		}

		const formData = await event.request.formData();
		const rawValues = {
			email: String(formData.get("email") ?? ""),
		};

		const parsed = forgotPasswordSchema.safeParse(rawValues);

		if (!parsed.success) {
			const firstIssue = parsed.error.issues[0];
			return fail(400, {
				success: false,
				error: firstIssue?.message ?? "Please check the form and try again.",
				values: rawValues,
			});
		}

		try {
			const normalizedEmail = normalizeEmail(parsed.data.email);
			const existingPasswordAccount = normalizedEmail
				? await db
						.select({ userId: user.id })
						.from(user)
						.innerJoin(
							account,
							and(eq(account.userId, user.id), isNotNull(account.password))
						)
						.where(eq(user.email, normalizedEmail))
						.limit(1)
				: [];

			if (normalizedEmail && existingPasswordAccount.length === 0) {
				const existingSsoOnlyAccount = await db
					.select({ userId: user.id })
					.from(user)
					.where(eq(user.email, normalizedEmail))
					.limit(1);

				if (existingSsoOnlyAccount.length > 0) {
					return fail(400, {
						success: false,
						error:
							"This account signs in with Google. Continue with Google from the login page instead.",
						values: rawValues,
					});
				}
			}

			await auth.api.requestPasswordReset({
				body: {
					email: parsed.data.email,
					redirectTo: "/reset-password",
				},
			});
			logger.info(
				{
					requestId: event.locals.requestId,
					emailHash: hashValue(normalizeEmail(parsed.data.email) ?? undefined),
					ip: getClientIp(event),
					userAgent: getUserAgent(event),
				},
				"auth.password_reset.requested"
			);

			return {
				success: true,
				message: "If that email address is in our system, you’ll receive a reset link shortly.",
			};
		} catch (error) {
			logger.error(
				{
					err: error,
					requestId: event.locals.requestId,
					emailHash: hashValue(normalizeEmail(parsed.data.email) ?? undefined),
					ip: getClientIp(event),
					userAgent: getUserAgent(event),
				},
				"auth.password_reset.failed"
			);
			return fail(500, {
				success: false,
				error: "We couldn't send the reset email right now. Please try again shortly.",
				values: rawValues,
			});
		}
	},
};
