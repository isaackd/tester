import { getMaterialConfig } from "$lib/server/materialConfigStore";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	return {
		materialConfig: await getMaterialConfig(),
	};
};
