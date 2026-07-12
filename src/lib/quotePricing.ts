import defaultMaterials, { type MaterialCatalog, type MaterialId } from "./materials";
import { defaultQuotePricingConfig, type QuotePricingConfig } from "./quotePricingConfig";

export type Unit = "mm" | "cm" | "in";
export type MaterialKey = MaterialId;

export function unitScale(unit: Unit) {
	return unit === "mm" ? 1 : unit === "cm" ? 10 : 25.4;
}

export function infillModifier(infill: number) {
	return infill / 100;
}

export function getEffectiveVolumeMm3(volumeMm3: number, unit: Unit) {
	return volumeMm3 * unitScale(unit) ** 3;
}

export function calculateQuotePrice({
	volumeMm3,
	unit,
	material,
	infill = 100,
	quantity = 1,
	sliceMetrics,
	pricingConfig = defaultQuotePricingConfig,
	materials = defaultMaterials,
}: {
	volumeMm3: number;
	unit: Unit;
	material: MaterialKey;
	infill?: number;
	quantity?: number;
	sliceMetrics?: {
		estimatedPrintTimeSeconds?: number | null;
		filamentUsedGrams?: number | null;
	};
	pricingConfig?: QuotePricingConfig;
	materials?: MaterialCatalog;
}) {
	if (sliceMetrics?.estimatedPrintTimeSeconds == null || sliceMetrics.filamentUsedGrams == null) {
		return null;
	}

	const selectedMaterial = materials[material];

	if (!selectedMaterial) {
		throw new Error(`Unknown material "${material}".`);
	}

	const effectiveVolumeMm3 = getEffectiveVolumeMm3(volumeMm3, unit);
	const effectiveVolumeCm3 = effectiveVolumeMm3 / 1000;
	const derivedPricePerGram =
		(selectedMaterial.pricePerMm3 * 1000) / selectedMaterial.densityGramsPerCm3;
	const materialCost = sliceMetrics.filamentUsedGrams * derivedPricePerGram;
	const infillAdjusted = materialCost * infillModifier(infill);
	const materialSubtotal = infillAdjusted * pricingConfig.materialMarkup;
	const machineTimeCost =
		(sliceMetrics.estimatedPrintTimeSeconds / 3600) * pricingConfig.machineTimeRatePerHour;
	const perPartSubtotal = materialSubtotal + machineTimeCost;
	const materialSubtotalTotal = materialSubtotal * quantity;
	const productionSubtotal = machineTimeCost * quantity;
	const setupAndProductionSubtotal =
		pricingConfig.setupFee + materialSubtotalTotal + productionSubtotal;
	const minimumOrderAdjustment = Math.max(
		0,
		pricingConfig.minimumOrder - setupAndProductionSubtotal
	);
	const subtotalBeforePayment = setupAndProductionSubtotal + minimumOrderAdjustment;
	const paymentProcessingFee =
		subtotalBeforePayment * pricingConfig.paymentFeeRate + pricingConfig.paymentFeeFixed;
	const feesSubtotal = pricingConfig.setupFee + minimumOrderAdjustment + paymentProcessingFee;
	const total = subtotalBeforePayment + paymentProcessingFee;

	return {
		effectiveVolumeMm3,
		effectiveVolumeCm3,
		materialCost,
		materialCostSource: "slice",
		infillAdjusted,
		materialSubtotal,
		materialSubtotalTotal,
		machineTimeCost,
		machineTimeSource: "slice",
		perPartSubtotal,
		productionSubtotal,
		setupFee: pricingConfig.setupFee,
		minimumOrderAdjustment,
		paymentProcessingFee,
		feesSubtotal,
		total,
	};
}
