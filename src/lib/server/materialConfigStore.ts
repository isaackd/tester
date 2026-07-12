import { asc, eq } from "drizzle-orm";
import {
	defaultMaterialConfig,
	materialConfigToCatalog,
	parseMaterialConfig,
	type MaterialCatalog,
	type MaterialConfig,
} from "$lib/materials";
import { db } from "$lib/server/db";
import { configMaterials } from "$lib/server/db/schema";

const DEFAULT_CONFIG_KEY = "default";

export async function getMaterialConfig(): Promise<MaterialConfig> {
	const rows = await db.query.configMaterials.findMany({
		where: eq(configMaterials.configKey, DEFAULT_CONFIG_KEY),
		orderBy: [asc(configMaterials.sortOrder), asc(configMaterials.id)],
	});

	if (rows.length === 0) {
		throw new Error(
			'Missing required material config rows in table "config_materials". Seed the config tables before starting the app.'
		);
	}

	return parseMaterialConfig(
		rows.map((row) => ({
			id: row.materialId,
			title: row.title,
			shortTitle: row.shortTitle,
			description: row.description,
			bestFor: row.bestFor,
			pricePerMm3: row.pricePerMm3,
			densityGramsPerCm3: row.densityGramsPerCm3,
			extra: JSON.parse(row.extraJson) as MaterialConfig[number]["extra"],
		}))
	);
}

export async function getMaterialCatalog(): Promise<MaterialCatalog> {
	return materialConfigToCatalog(await getMaterialConfig());
}

export async function saveMaterialConfig(config: MaterialConfig) {
	const parsedConfig = parseMaterialConfig(config);

	await db.transaction(async (tx) => {
		await tx.delete(configMaterials).where(eq(configMaterials.configKey, DEFAULT_CONFIG_KEY));

		if (parsedConfig.length > 0) {
			await tx.insert(configMaterials).values(
				parsedConfig.map((material, index) => ({
					configKey: DEFAULT_CONFIG_KEY,
					sortOrder: index,
					materialId: material.id,
					title: material.title,
					shortTitle: material.shortTitle,
					description: material.description,
					bestFor: material.bestFor,
					pricePerMm3: material.pricePerMm3,
					densityGramsPerCm3: material.densityGramsPerCm3,
					extraJson: JSON.stringify(material.extra),
				}))
			);
		}
	});

	return parsedConfig;
}

export { defaultMaterialConfig };
