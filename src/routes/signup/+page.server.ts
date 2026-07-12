import { redirect } from "@sveltejs/kit";
import { auth, requireGuestPageAccess } from "$lib/server/auth";
import { sanitizeLocalRedirectTarget } from "$lib/server/redirect";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ url, request }) => {
	requireGuestPageAccess(
		await auth.api.getSession({
			headers: request.headers,
		})
	);

	const redirectTo = sanitizeLocalRedirectTarget(url.searchParams.get("redirect"));
	const params = new URLSearchParams();

	if (redirectTo !== "/") {
		params.set("redirect", redirectTo);
	}

	const suffix = params.size ? `?${params.toString()}` : "";
	throw redirect(307, `/register${suffix}`);
};
