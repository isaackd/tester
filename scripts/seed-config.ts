import "dotenv/config";
import fs from "node:fs";
import { eq } from "drizzle-orm";
import { db } from "../src/lib/server/db";
import {
	configPacking,
	configPackingBoxes,
	configMaterials,
	configPricing,
} from "../src/lib/server/db/schema";
import { parsePackingConfig, type PackingConfig } from "../src/lib/server/packing";
import { parseMaterialConfig, type MaterialConfig } from "../src/lib/materials";
import { quotePricingConfigSchema } from "../src/lib/server/quotePricingConfig";
import type { QuotePricingConfig } from "../src/lib/quotePricingConfig";

const DEFAULT_CONFIG_KEY = "default";

function readJsonFile<T>(relativePath: string): T {
	const fileUrl = new URL(relativePath, import.meta.url);
	return JSON.parse(fs.readFileSync(fileUrl, "utf8")) as T;
}

async function seedPricingConfig(config: QuotePricingConfig) {
	const existing = await db.query.configPricing.findFirst({
		where: eq(configPricing.key, DEFAULT_CONFIG_KEY),
	});

	if (existing) {
		console.log('Skipping config_pricing; "default" row already exists.');
		return;
	}

	await db.insert(configPricing).values({
		key: DEFAULT_CONFIG_KEY,
		...config,
		updatedAt: new Date(),
	});

	console.log('Seeded config_pricing with "default" row.');
}

async function seedPackingConfig(config: PackingConfig) {
	const existing = await db.query.configPacking.findFirst({
		where: eq(configPacking.key, DEFAULT_CONFIG_KEY),
	});

	if (existing) {
		console.log('Skipping config_packing; "default" row already exists.');
		return;
	}

	await db.transaction(async (tx) => {
		await tx.insert(configPacking).values({
			key: DEFAULT_CONFIG_KEY,
			itemPaddingMm: config.itemProtection?.paddingMm ?? 0,
			betweenItemsMm: config.itemProtection?.betweenItemsMm ?? 0,
			wallClearanceMm: config.boxProtection?.wallClearanceMm ?? 0,
			topBottomClearanceMm: config.boxProtection?.topBottomClearanceMm ?? 0,
			baseWeightGrams: config.packingMaterial?.baseWeightGrams ?? 0,
			minimumWeightGrams: config.packingMaterial?.minimumWeightGrams ?? 0,
			voidFillDensityGramsPerLiter: config.packingMaterial?.voidFillDensityGramsPerLiter ?? 0,
			updatedAt: new Date(),
		});

		await tx.insert(configPackingBoxes).values(
			config.boxes.map((box, index) => ({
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
	});

	console.log('Seeded config_packing and config_packing_boxes with "default" rows.');
}

async function seedMaterialConfig(config: MaterialConfig) {
	const existing = await db.query.configMaterials.findFirst({
		where: eq(configMaterials.configKey, DEFAULT_CONFIG_KEY),
	});

	if (existing) {
		console.log('Skipping config_materials; "default" rows already exist.');
		return;
	}

	await db.insert(configMaterials).values(
		config.map((material, index) => ({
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

	console.log('Seeded config_materials with "default" rows.');
}

async function main() {
	const pricingSeed = quotePricingConfigSchema.parse(
		readJsonFile<QuotePricingConfig>("../src/lib/server/quotePricingConfig.json")
	);
	const packingSeed = parsePackingConfig(
		readJsonFile<PackingConfig>("../src/lib/server/packingConfig.json")
	);
	const materialSeed = parseMaterialConfig(
		readJsonFile<MaterialConfig>("../src/lib/materialConfig.json")
	);

	await seedPricingConfig(pricingSeed);
	await seedPackingConfig(packingSeed);
	await seedMaterialConfig(materialSeed);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
