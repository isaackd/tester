import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "$lib/server/db";
import { env } from "$lib/server/env";
import { sendPasswordResetEmail, sendVerificationEmail } from "$lib/server/email";
import { redirect } from "@sveltejs/kit";

export const auth = betterAuth({
	baseURL: env.BETTER_AUTH_BASE_URL,
	secret: env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, {
		provider: "sqlite",
	}),
	emailAndPassword: {
		enabled: true,
		autoSignIn: false,
		requireEmailVerification: true,
		revokeSessionsOnPasswordReset: true,
		sendResetPassword: async ({ user, url }) => {
			await sendPasswordResetEmail({
				user: {
					name: user.name,
					email: user.email,
				},
				url,
			});
		},
	},
	emailVerification: {
		sendOnSignUp: true,
		sendOnSignIn: true,
		autoSignInAfterVerification: true,
		sendVerificationEmail: async ({ user, url }) => {
			await sendVerificationEmail({
				user: {
					name: user.name,
					email: user.email,
				},
				url,
			});
		},
	},
	socialProviders: {
		google: {
			clientId: env.AUTH_GOOGLE_ID,
			clientSecret: env.AUTH_GOOGLE_SECRET,
		},
	},

	user: {
		additionalFields: {
			waveCustomerId: {
				type: "string",
				input: false,
			},
			isAdmin: {
				type: "boolean",
				input: false,
			},
		},
	},
});

export function requireAdminPageAccess(session: Awaited<ReturnType<typeof auth.api.getSession>>) {
	if (session?.user?.isAdmin) {
		return session;
	}

	throw redirect(303, session?.user?.id ? "/dashboard" : "/");
}

export function requireGuestPageAccess(
	session: Awaited<ReturnType<typeof auth.api.getSession>>,
	redirectTo = "/dashboard"
) {
	if (session?.user?.id) {
		throw redirect(303, redirectTo);
	}

	return session;
}
