import { calculateQuotePrice } from "$lib/quotePricing";
import type { QuotePricingConfig } from "$lib/quotePricingConfig";
import type { MaterialCatalog } from "$lib/materials";

export const quoteProgressLabels = {
	uploaded: "Queued for slicing",
	slicing: "Slicing in progress",
	quoted: "Quote ready",
	needs_review: "Needs manual review",
	failed: "Unable to complete automatically",
} as const;

export type QuoteLifecycleStatus = keyof typeof quoteProgressLabels;

export function getQuoteProgressLabel(status: string | null | undefined) {
	if (!status) {
		return "Queued for slicing";
	}

	return quoteProgressLabels[status as QuoteLifecycleStatus] ?? "Queued for slicing";
}

export function buildQuotePricingResult(input: {
	volumeMm3: number;
	unit: "mm" | "cm" | "in";
	material: Parameters<typeof calculateQuotePrice>[0]["material"];
	infill: number;
	quantity: number;
	sliceMetrics?: {
		estimatedPrintTimeSeconds?: number | null;
		filamentUsedGrams?: number | null;
	};
	pricingConfig?: QuotePricingConfig;
	materials?: MaterialCatalog;
}) {
	const pricing = calculateQuotePrice(input);
	if (!pricing) {
		return null;
	}

	return {
		materialSubtotalPerPart: pricing.materialSubtotal,
		productionSubtotalPerPart: pricing.machineTimeCost,
		estimatedMaterialGramsPerPart: input.sliceMetrics?.filamentUsedGrams ?? null,
		materialSubtotal: pricing.materialSubtotalTotal,
		productionSubtotal: pricing.productionSubtotal,
		feesSubtotal: pricing.feesSubtotal,
		total: pricing.total,
		effectiveVolumeCm3: pricing.effectiveVolumeCm3,
		effectiveVolumeMm3: pricing.effectiveVolumeMm3,
	};
}
