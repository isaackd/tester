import { auth, requireAdminPageAccess } from "$lib/server/auth";
import { getStorageReport } from "$lib/server/admin/storageReport";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
	requireAdminPageAccess(
		await auth.api.getSession({
			headers: event.request.headers,
		})
	);

	return await getStorageReport();
};
