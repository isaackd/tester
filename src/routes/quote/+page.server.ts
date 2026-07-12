import { getMaterialConfig } from "$lib/server/materialConfigStore";
import { getQuotePricingConfig } from "$lib/server/quotePricingConfig";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	const [materialConfig, quotePricingConfig] = await Promise.all([
		getMaterialConfig(),
		getQuotePricingConfig(),
	]);

	return {
		materialConfig,
		maxInstantQuoteDimensionMm: quotePricingConfig.maxInstantQuoteDimensionMm,
	};
};
