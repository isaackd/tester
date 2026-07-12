import { calculateQuotePrice, type MaterialKey, type Unit } from "$lib/quotePricing";
import type { MaterialCatalog } from "$lib/materials";
import type { QuotePricingConfig } from "$lib/quotePricingConfig";

export type StoredPricingMode = "calculated" | "manual";

export type OrderPricingSnapshot = {
	pricingMode: StoredPricingMode;
	materialSubtotalCents: number;
	productionSubtotalCents: number;
	feesSubtotalCents: number;
	totalCents: number;
};

type OrderPricingInput = {
	pricingMode?: string | null;
	materialSubtotalCents?: number | null;
	productionSubtotalCents?: number | null;
	feesSubtotalCents?: number | null;
	totalCents?: number | null;
	totalAmount?: number | null;
	quote: {
		unit: Unit;
		material: MaterialKey;
		infill?: number | null;
		quantity: number;
		model: {
			volumeMm3: number;
		};
	};
};

export type OrderPricingDisplay = {
	pricingMode: StoredPricingMode;
	materialSubtotal: number;
	productionSubtotal: number;
	feesSubtotal: number;
	total: number;
	isStored: boolean;
	showBreakdown: boolean;
};

function toCents(value: number) {
	return Math.round(value * 100);
}

function toDollars(value: number) {
	return value / 100;
}

export function dollarsToCents(value: number) {
	return toCents(value);
}

export function centsToDollars(value: number) {
	return toDollars(value);
}

export function buildCalculatedOrderPricingSnapshot(args: {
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
}): OrderPricingSnapshot {
	const breakdown = calculateQuotePrice(args);
	if (!breakdown) {
		throw new Error("Slice-based pricing data is required before calculating an order price.");
	}

	return {
		pricingMode: "calculated",
		materialSubtotalCents: toCents(breakdown.materialSubtotalTotal),
		productionSubtotalCents: toCents(breakdown.productionSubtotal),
		feesSubtotalCents: toCents(breakdown.feesSubtotal),
		totalCents: toCents(breakdown.total),
	};
}

export function buildManualOrderPricingSnapshot(totalCents: number): OrderPricingSnapshot {
	return {
		pricingMode: "manual",
		materialSubtotalCents: 0,
		productionSubtotalCents: totalCents,
		feesSubtotalCents: 0,
		totalCents,
	};
}

export function getStoredOrderPricing(
	input: Pick<
		OrderPricingInput,
		| "pricingMode"
		| "materialSubtotalCents"
		| "productionSubtotalCents"
		| "feesSubtotalCents"
		| "totalCents"
		| "totalAmount"
	>
): OrderPricingDisplay | null {
	const storedTotalCents = input.totalAmount ?? input.totalCents;

	if (
		storedTotalCents == null ||
		input.materialSubtotalCents == null ||
		input.productionSubtotalCents == null ||
		input.feesSubtotalCents == null ||
		(input.pricingMode !== "manual" && input.pricingMode !== "calculated")
	) {
		return null;
	}

	return {
		pricingMode: input.pricingMode,
		materialSubtotal: toDollars(input.materialSubtotalCents),
		productionSubtotal: toDollars(input.productionSubtotalCents),
		feesSubtotal: toDollars(input.feesSubtotalCents),
		total: toDollars(storedTotalCents),
		isStored: true,
		showBreakdown: input.pricingMode !== "manual",
	};
}

export function getOrderPricing(input: OrderPricingInput): OrderPricingDisplay {
	const storedPricing = getStoredOrderPricing(input);
	if (storedPricing) {
		return storedPricing;
	}

	throw new Error("Order pricing is unavailable until slice-based pricing has been stored.");
}
