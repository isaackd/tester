import { z } from "zod";
import materialConfigJson from "./materialConfig.json";

export const materialColorSchema = z.object({
	name: z.string().trim().min(1).max(60),
	hex: z
		.string()
		.trim()
		.regex(/^#[0-9a-fA-F]{6}$/),
});

export const materialExtraSchema = z.object({
	tags: z.array(z.string().trim().min(1).max(40)).min(1).max(8),
	availableColors: z.array(materialColorSchema).max(24).default([]),
	whenToChoose: z.array(z.string().trim().min(1).max(240)).max(12).default([]),
});

export const materialDefinitionSchema = z.object({
	id: z
		.string()
		.trim()
		.min(1)
		.max(64)
		.regex(/^[a-z0-9_]+$/, "Material ids must use lowercase letters, numbers, and underscores."),
	title: z.string().trim().min(1).max(120),
	shortTitle: z.string().trim().min(1).max(40),
	description: z.string().trim().min(1).max(500),
	bestFor: z.string().trim().min(1).max(160),
	pricePerMm3: z.number().finite().min(0),
	densityGramsPerCm3: z.number().finite().positive(),
	extra: materialExtraSchema,
});

export type MaterialDefinition = z.infer<typeof materialDefinitionSchema>;
export type MaterialConfig = MaterialDefinition[];
export type MaterialCatalog = Record<string, MaterialDefinition>;
export type MaterialId = string;

const materialConfigSchema = z
	.array(materialDefinitionSchema)
	.min(1, "Add at least one material.")
	.superRefine((materials, ctx) => {
		const seenIds = new Set<string>();

		for (const [index, material] of materials.entries()) {
			if (seenIds.has(material.id)) {
				ctx.addIssue({
					code: "custom",
					message: `Duplicate material id "${material.id}".`,
					path: [index, "id"],
				});
				continue;
			}

			seenIds.add(material.id);
		}
	});

export function parseMaterialConfig(raw: unknown): MaterialConfig {
	return materialConfigSchema.parse(raw);
}

export function materialConfigToCatalog(config: readonly MaterialDefinition[]): MaterialCatalog {
	const catalog: MaterialCatalog = {};

	for (const material of parseMaterialConfig(config)) {
		catalog[material.id] = material;
	}

	return catalog;
}

export function materialCatalogToConfig(catalog: MaterialCatalog): MaterialConfig {
	return parseMaterialConfig(Object.values(catalog));
}

export const defaultMaterialConfig = parseMaterialConfig(materialConfigJson);

const materials = materialConfigToCatalog(defaultMaterialConfig);

export default materials;
