import { building } from "$app/environment";
import { getPackingConfig } from "$lib/server/packingConfigStore";
import { getQuotePricingConfig } from "$lib/server/quotePricingConfig";
import { logger } from "$lib/server/logger";

function terminateProcessForStartupFailure() {
	setTimeout(() => {
		process.exit(1);
	}, 0);
}

export async function verifyRequiredConfigOnStartup() {
	if (building) {
		return;
	}

	const startedAt = Date.now();

	try {
		await Promise.all([getQuotePricingConfig(), getPackingConfig()]);
		logger.info(
			{
				durationMs: Date.now() - startedAt,
			},
			"config.startup.ready"
		);
	} catch (error) {
		logger.error(
			{
				err: error,
				durationMs: Date.now() - startedAt,
			},
			"config.startup.missing"
		);
		terminateProcessForStartupFailure();
		throw error;
	}
}
