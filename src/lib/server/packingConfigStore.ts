import { asc, eq } from "drizzle-orm";
import type { PackingConfig } from "$lib/server/packing";
import { formatPackingBoxesJson, parsePackingConfig } from "$lib/server/packing";
import { db } from "$lib/server/db";
import { configPacking, configPackingBoxes } from "$lib/server/db/schema";

const DEFAULT_CONFIG_KEY = "default";

export async function getPackingConfig(): Promise<PackingConfig> {
	const [configRecord, boxRecords] = await Promise.all([
		db.query.configPacking.findFirst({
			where: eq(configPacking.key, DEFAULT_CONFIG_KEY),
		}),
		db.query.configPackingBoxes.findMany({
			where: eq(configPackingBoxes.configKey, DEFAULT_CONFIG_KEY),
			orderBy: [asc(configPackingBoxes.sortOrder), asc(configPackingBoxes.id)],
		}),
	]);

	if (!configRecord) {
		throw new Error(
			'Missing required packing config in table "config_packing". Seed the config tables before starting the app.'
		);
	}

	return parsePackingConfig({
		itemProtection: {
			paddingMm: configRecord.itemPaddingMm,
			betweenItemsMm: configRecord.betweenItemsMm,
		},
		boxProtection: {
			wallClearanceMm: configRecord.wallClearanceMm,
			topBottomClearanceMm: configRecord.topBottomClearanceMm,
		},
		packingMaterial: {
			baseWeightGrams: configRecord.baseWeightGrams,
			minimumWeightGrams: configRecord.minimumWeightGrams,
			voidFillDensityGramsPerLiter: configRecord.voidFillDensityGramsPerLiter,
		},
		boxes:
			boxRecords.length > 0
				? boxRecords.map((box) => ({
						id: box.boxId,
						name: box.name ?? undefined,
						widthMm: box.widthMm,
						heightMm: box.heightMm,
						depthMm: box.depthMm,
						maxWeightGrams: box.maxWeightGrams ?? undefined,
					}))
				: (() => {
						throw new Error(
							'Missing required packing box rows in table "config_packing_boxes". Seed the config tables before starting the app.'
						);
					})(),
	});
}

export async function savePackingConfig(config: PackingConfig) {
	const parsedConfig = parsePackingConfig(config);

	await db.transaction(async (tx) => {
		await tx.delete(configPackingBoxes).where(eq(configPackingBoxes.configKey, DEFAULT_CONFIG_KEY));
		await tx.delete(configPacking).where(eq(configPacking.key, DEFAULT_CONFIG_KEY));

		await tx.insert(configPacking).values({
			key: DEFAULT_CONFIG_KEY,
			itemPaddingMm: parsedConfig.itemProtection?.paddingMm ?? 0,
			betweenItemsMm: parsedConfig.itemProtection?.betweenItemsMm ?? 0,
			wallClearanceMm: parsedConfig.boxProtection?.wallClearanceMm ?? 0,
			topBottomClearanceMm: parsedConfig.boxProtection?.topBottomClearanceMm ?? 0,
			baseWeightGrams: parsedConfig.packingMaterial?.baseWeightGrams ?? 0,
			minimumWeightGrams: parsedConfig.packingMaterial?.minimumWeightGrams ?? 0,
			voidFillDensityGramsPerLiter: parsedConfig.packingMaterial?.voidFillDensityGramsPerLiter ?? 0,
			updatedAt: new Date(),
		});

		if (parsedConfig.boxes.length > 0) {
			await tx.insert(configPackingBoxes).values(
				parsedConfig.boxes.map((box, index) => ({
					configKey: DEFAULT_CONFIG_KEY,
					sortOrder: index,
					boxId: box.id,
					name: box.name ?? null,
					widthMm: box.widthMm,
					heightMm: box.heightMm,
					depthMm: box.depthMm,
					maxWeightGrams: box.maxWeightGrams ?? null,
				}))
			);
		}
	});

	return parsedConfig;
}

export { formatPackingBoxesJson };
