import { fail } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Actions, PageServerLoad } from "./$types";
import { isAPIError } from "better-auth/api";
import { auth, requireGuestPageAccess } from "$lib/server/auth";
import { db } from "$lib/server/db";
import { user } from "$lib/server/db/authSchema";
import {
	getClientIp,
	getUserAgent,
	hashValue,
	normalizeEmail,
	runLoggedDbOperation,
} from "$lib/server/logger";
import {
	buildAuthContinuePath,
	getQuotePublicIdFromRedirectTarget,
	sanitizeLocalRedirectTarget,
} from "$lib/server/redirect";

const registerSchema = z.object({
	email: z.email(),
	password: z.string().min(8).max(128),
});

export const load: PageServerLoad = async ({ request, url }) => {
	requireGuestPageAccess(
		await auth.api.getSession({
			headers: request.headers,
		})
	);

	const redirectTarget = sanitizeLocalRedirectTarget(url.searchParams.get("redirect"));
	const isQuoteRedirect = Boolean(getQuotePublicIdFromRedirectTarget(redirectTarget));

	return {
		authRedirectTarget: buildAuthContinuePath(redirectTarget),
		redirectTarget,
		isCheckoutRedirect: isQuoteRedirect,
	};
};

export const actions: Actions = {
	default: async (event) => {
		const { request, url, locals } = event;
		const logger = locals.logger;
		requireGuestPageAccess(
			await auth.api.getSession({
				headers: request.headers,
			})
		);

		const formData = await request.formData();
		const rawEmail = String(formData.get("email") ?? "");
		const rawPassword = String(formData.get("password") ?? "");
		const redirectTarget = sanitizeLocalRedirectTarget(url.searchParams.get("redirect"));
		const authRedirectTarget = buildAuthContinuePath(redirectTarget);

		const parsed = registerSchema.safeParse({
			email: rawEmail,
			password: rawPassword,
		});

		if (!parsed.success) {
			return fail(400, {
				error: "Please check the form and try again.",
				values: {
					email: rawEmail,
				},
			});
		}

		const email = parsed.data.email.toLowerCase();
		const displayName = email.split("@")[0]?.trim() || "Protomass User";

		const existingUser = await runLoggedDbOperation(
			logger,
			{ operation: "select", table: "user" },
			() =>
				db.query.user.findFirst({
					where: eq(user.email, email),
					columns: {
						id: true,
					},
				})
		);

		if (existingUser) {
			return fail(400, {
				error:
					"An account already exists for that email. Sign in instead, or use password reset only if you created it with email and password.",
				values: {
					email,
				},
			});
		}

		try {
			await auth.api.signUpEmail({
				body: {
					email,
					password: parsed.data.password,
					name: displayName,
					callbackURL: authRedirectTarget,
				},
				headers: request.headers,
			});
			logger.info(
				{
					requestId: locals.requestId,
					emailHash: hashValue(normalizeEmail(email) ?? undefined),
					ip: getClientIp(event),
					userAgent: getUserAgent(event),
				},
				"auth.sign_up.success"
			);
		} catch (error) {
			logger.warn(
				{
					err: error,
					requestId: locals.requestId,
					emailHash: hashValue(normalizeEmail(email) ?? undefined),
					ip: getClientIp(event),
					userAgent: getUserAgent(event),
					reason: isAPIError(error) ? `http_${error.status}` : "sign_up_failed",
				},
				"auth.access_denied"
			);
			if (isAPIError(error) && error.status === 422) {
				return fail(400, {
					error:
						"An account already exists for that email. Sign in instead, or use password reset only if you created it with email and password.",
					values: {
						email,
					},
				});
			}

			logger.error(
				{
					err: error,
					requestId: locals.requestId,
					emailHash: hashValue(normalizeEmail(email) ?? undefined),
					ip: getClientIp(event),
					userAgent: getUserAgent(event),
				},
				"auth.sign_up.failed"
			);
			return fail(500, {
				error: "Unable to create your account right now. Please try again shortly.",
				values: {
					email,
				},
			});
		}

		return {
			success: true,
			verificationEmail: email,
		};
	},
};
