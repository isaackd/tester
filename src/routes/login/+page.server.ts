import { auth, requireGuestPageAccess } from "$lib/server/auth";
import { buildAuthContinuePath, sanitizeLocalRedirectTarget } from "$lib/server/redirect";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ request, url }) => {
	requireGuestPageAccess(
		await auth.api.getSession({
			headers: request.headers,
		})
	);

	const redirectTarget = sanitizeLocalRedirectTarget(url.searchParams.get("redirect"));
	const resetNotice = url.searchParams.get("reset")
		? "Your password has been updated. Sign in with the new password."
		: "";

	return {
		authRedirectTarget: buildAuthContinuePath(redirectTarget),
		redirectTarget,
		resetNotice,
	};
};
