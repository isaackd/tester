import { eq } from "drizzle-orm";
import { z } from "zod";
import { type QuotePricingConfig } from "$lib/quotePricingConfig";
import { db } from "$lib/server/db";
import { configPricing } from "$lib/server/db/schema";

const quotePricingConfigSchema = z.object({
	materialMarkup: z.number().finite().positive(),
	setupFee: z.number().finite().min(0),
	minimumOrder: z.number().finite().min(0),
	machineTimeRatePerHour: z.number().finite().min(0),
	paymentFeeRate: z.number().finite().min(0),
	paymentFeeFixed: z.number().finite().min(0),
	maxInstantQuoteDimensionMm: z.number().finite().positive(),
});

const DEFAULT_CONFIG_KEY = "default";

function parseQuotePricingConfig(raw: unknown): QuotePricingConfig {
	return quotePricingConfigSchema.parse(raw);
}

export async function getQuotePricingConfig(): Promise<QuotePricingConfig> {
	const record = await db.query.configPricing.findFirst({
		where: eq(configPricing.key, DEFAULT_CONFIG_KEY),
	});

	if (!record) {
		throw new Error(
			'Missing required pricing config in table "config_pricing". Seed the config tables before starting the app.'
		);
	}

	return parseQuotePricingConfig(record);
}

export async function saveQuotePricingConfig(config: QuotePricingConfig) {
	const parsedConfig = parseQuotePricingConfig(config);

	await db.delete(configPricing).where(eq(configPricing.key, DEFAULT_CONFIG_KEY));
	await db.insert(configPricing).values({
		key: DEFAULT_CONFIG_KEY,
		...parsedConfig,
		updatedAt: new Date(),
	});

	return parsedConfig;
}

export { quotePricingConfigSchema };
