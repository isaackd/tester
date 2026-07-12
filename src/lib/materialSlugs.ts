import type { MaterialDefinition, MaterialId } from "$lib/materials";

export function materialIdToSlug(id: MaterialId) {
	return id.replaceAll("_", "-");
}

export function materialSlugToId(slug: string): MaterialId {
	return slug.trim().toLowerCase().replaceAll("-", "_");
}

export function getMaterialCategory(material: Pick<MaterialDefinition, "id" | "title">) {
	const normalized = `${material.id} ${material.title}`.toLowerCase();
	return normalized.includes("resin") ? "Resins" : "Filaments";
}
