import { auth } from "$lib/server/auth";
import { getClientIp, getUserAgent } from "$lib/server/logger";
import { passwordResetLimiter, limitedActionFailure } from "$lib/server/security/rateLimit";
import { isTrustedSameOriginRequest } from "$lib/server/security/request";
import { fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { z } from "zod";

const resetPasswordSchema = z
	.object({
		token: z.string().min(1, "Your reset link is missing a token."),
		newPassword: z.string().min(8, "Password must be at least 8 characters."),
		confirmPassword: z.string().min(8, "Please confirm your password."),
	})
	.refine((data) => data.newPassword === data.confirmPassword, {
		path: ["confirmPassword"],
		message: "Passwords do not match.",
	});

export const load: PageServerLoad = async ({ url }) => {
	const token = url.searchParams.get("token") ?? "";
	const error = url.searchParams.get("error") ?? "";

	if (!token && !error) {
		throw redirect(303, "/forgot-password");
	}

	return {
		token,
		error,
	};
};

export const actions: Actions = {
	default: async (event) => {
		const logger = event.locals.logger;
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
				action: "auth_password_reset_complete",
			}
		);
		if (limitedResponse) {
			return limitedResponse;
		}

		const formData = await event.request.formData();
		const rawValues = {
			token: String(formData.get("token") ?? ""),
			newPassword: String(formData.get("newPassword") ?? ""),
			confirmPassword: String(formData.get("confirmPassword") ?? ""),
		};

		const parsed = resetPasswordSchema.safeParse(rawValues);

		if (!parsed.success) {
			const firstIssue = parsed.error.issues[0];
			return fail(400, {
				success: false,
				error: firstIssue?.message ?? "Please check the form and try again.",
				values: rawValues,
			});
		}

		try {
			await auth.api.resetPassword({
				body: {
					newPassword: parsed.data.newPassword,
					token: parsed.data.token,
				},
			});
			logger.info(
				{
					requestId: event.locals.requestId,
					ip: getClientIp(event),
					userAgent: getUserAgent(event),
				},
				"auth.password_reset.completed"
			);
		} catch (error) {
			logger.warn(
				{
					err: error,
					requestId: event.locals.requestId,
					ip: getClientIp(event),
					userAgent: getUserAgent(event),
					reason: "invalid_or_expired_reset_token",
				},
				"auth.password_reset.invalid_or_expired"
			);
			return fail(400, {
				success: false,
				error: "That reset link is invalid or expired. Please request a new one.",
				values: rawValues,
			});
		}

		throw redirect(303, "/login?reset=1");
	},
};
