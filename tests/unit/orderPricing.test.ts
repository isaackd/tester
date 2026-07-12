import { describe, expect, it } from "vitest";

import {
	buildCalculatedOrderPricingSnapshot,
	buildManualOrderPricingSnapshot,
	centsToDollars,
	dollarsToCents,
	getOrderPricing,
	getStoredOrderPricing,
} from "../../src/lib/orders/orderPricing";

describe("money conversion helpers", () => {
	it("converts dollars to cents and cents back to dollars", () => {
		expect(dollarsToCents(7.49271)).toBe(749);
		expect(centsToDollars(749)).toBe(7.49);
	});
});

describe("buildCalculatedOrderPricingSnapshot", () => {
	it("maps a calculated quote breakdown into stored cents", () => {
		expect(
			buildCalculatedOrderPricingSnapshot({
				volumeMm3: 1_000,
				unit: "mm",
				material: "pla",
				infill: 100,
				quantity: 1,
				sliceMetrics: {
					estimatedPrintTimeSeconds: 1_800,
					filamentUsedGrams: 10,
				},
			})
		).toEqual({
			pricingMode: "calculated",
			materialSubtotalCents: 24,
			productionSubtotalCents: 175,
			feesSubtotalCents: 550,
			totalCents: 749,
		});
	});

	it("throws when slice-based pricing data is missing", () => {
		expect(() =>
			buildCalculatedOrderPricingSnapshot({
				volumeMm3: 1_000,
				unit: "mm",
				material: "pla",
			})
		).toThrow("Slice-based pricing data is required before calculating an order price.");
	});
});

describe("buildManualOrderPricingSnapshot", () => {
	it("stores the full total in the production subtotal", () => {
		expect(buildManualOrderPricingSnapshot(2_345)).toEqual({
			pricingMode: "manual",
			materialSubtotalCents: 0,
			productionSubtotalCents: 2_345,
			feesSubtotalCents: 0,
			totalCents: 2_345,
		});
	});
});

describe("getStoredOrderPricing", () => {
	it("returns display pricing for valid stored calculated data", () => {
		expect(
			getStoredOrderPricing({
				pricingMode: "calculated",
				materialSubtotalCents: 24,
				productionSubtotalCents: 175,
				feesSubtotalCents: 550,
				totalCents: 749,
			})
		).toEqual({
			pricingMode: "calculated",
			materialSubtotal: 0.24,
			productionSubtotal: 1.75,
			feesSubtotal: 5.5,
			total: 7.49,
			isStored: true,
			showBreakdown: true,
		});
	});

	it("returns display pricing for valid stored manual data", () => {
		expect(
			getStoredOrderPricing({
				pricingMode: "manual",
				materialSubtotalCents: 0,
				productionSubtotalCents: 2_345,
				feesSubtotalCents: 0,
				totalCents: 2_345,
			})
		).toEqual({
			pricingMode: "manual",
			materialSubtotal: 0,
			productionSubtotal: 23.45,
			feesSubtotal: 0,
			total: 23.45,
			isStored: true,
			showBreakdown: false,
		});
	});

	it("prefers the stored total amount when tax has been persisted separately", () => {
		expect(
			getStoredOrderPricing({
				pricingMode: "manual",
				materialSubtotalCents: 0,
				productionSubtotalCents: 2_345,
				feesSubtotalCents: 0,
				totalCents: 2_345,
				totalAmount: 2_650,
			})
		).toEqual({
			pricingMode: "manual",
			materialSubtotal: 0,
			productionSubtotal: 23.45,
			feesSubtotal: 0,
			total: 26.5,
			isStored: true,
			showBreakdown: false,
		});
	});

	it("returns null for invalid pricing modes or missing fields", () => {
		expect(
			getStoredOrderPricing({
				pricingMode: "estimate",
				materialSubtotalCents: 24,
				productionSubtotalCents: 175,
				feesSubtotalCents: 550,
				totalCents: 749,
			})
		).toBeNull();

		expect(
			getStoredOrderPricing({
				pricingMode: "manual",
				materialSubtotalCents: 0,
				productionSubtotalCents: 2_345,
				feesSubtotalCents: 0,
			})
		).toBeNull();
	});
});

describe("getOrderPricing", () => {
	it("returns the stored pricing when present", () => {
		expect(
			getOrderPricing({
				pricingMode: "manual",
				materialSubtotalCents: 0,
				productionSubtotalCents: 2_345,
				feesSubtotalCents: 0,
				totalCents: 2_345,
				quote: {
					unit: "mm",
					material: "pla",
					quantity: 1,
					model: { volumeMm3: 1_000 },
				},
			})
		).toEqual({
			pricingMode: "manual",
			materialSubtotal: 0,
			productionSubtotal: 23.45,
			feesSubtotal: 0,
			total: 23.45,
			isStored: true,
			showBreakdown: false,
		});
	});

	it("throws when stored pricing is unavailable", () => {
		expect(() =>
			getOrderPricing({
				quote: {
					unit: "mm",
					material: "pla",
					quantity: 1,
					model: { volumeMm3: 1_000 },
				},
			})
		).toThrow("Order pricing is unavailable until slice-based pricing has been stored.");
	});
});
