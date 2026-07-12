import { error } from "@sveltejs/kit";
import { materialIdToSlug, materialSlugToId } from "$lib/materialSlugs";
import { getMaterialConfig } from "$lib/server/materialConfigStore";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
	const materialConfig = await getMaterialConfig();
	const materialId = materialSlugToId(params.slug);
	const material = materialConfig.find((entry) => entry.id === materialId);

	if (!material) {
		throw error(404, "Material not found");
	}

	return {
		slug: materialIdToSlug(material.id),
		material,
	};
};
