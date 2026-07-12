import { describe, expect, it } from "vitest";

import {
	calculateQuotePrice,
	getEffectiveVolumeMm3,
	infillModifier,
	unitScale,
} from "../../src/lib/quotePricing";

describe("unitScale", () => {
	it("returns the correct scale for each supported unit", () => {
		expect(unitScale("mm")).toBe(1);
		expect(unitScale("cm")).toBe(10);
		expect(unitScale("in")).toBe(25.4);
	});
});

describe("infillModifier", () => {
	it("converts infill percentages to multipliers", () => {
		expect(infillModifier(0)).toBe(0);
		expect(infillModifier(50)).toBe(0.5);
		expect(infillModifier(100)).toBe(1);
	});
});

describe("getEffectiveVolumeMm3", () => {
	it("converts the source volume into cubic millimeters for each unit", () => {
		expect(getEffectiveVolumeMm3(125, "mm")).toBe(125);
		expect(getEffectiveVolumeMm3(125, "cm")).toBe(125_000);
		expect(getEffectiveVolumeMm3(1, "in")).toBeCloseTo(16_387.064, 6);
	});
});

describe("calculateQuotePrice", () => {
	it("returns null when slice-based metrics are incomplete", () => {
		expect(
			calculateQuotePrice({
				volumeMm3: 1_000,
				unit: "mm",
				material: "pla",
			})
		).toBeNull();

		expect(
			calculateQuotePrice({
				volumeMm3: 1_000,
				unit: "mm",
				material: "pla",
				sliceMetrics: { estimatedPrintTimeSeconds: 1_800 },
			})
		).toBeNull();
	});

	it("returns the full expected pricing breakdown for a nominal quote", () => {
		const breakdown = calculateQuotePrice({
			volumeMm3: 1_000,
			unit: "mm",
			material: "pla",
			infill: 100,
			quantity: 1,
			sliceMetrics: {
				estimatedPrintTimeSeconds: 1_800,
				filamentUsedGrams: 10,
			},
		});

		expect(breakdown).not.toBeNull();
		expect(breakdown).toMatchObject({
			effectiveVolumeMm3: 1_000,
			effectiveVolumeCm3: 1,
			materialCostSource: "slice",
			machineTimeSource: "slice",
			setupFee: 5,
		});
		expect(breakdown?.materialCost).toBeCloseTo(0.2, 6);
		expect(breakdown?.infillAdjusted).toBeCloseTo(0.2, 6);
		expect(breakdown?.materialSubtotal).toBeCloseTo(0.24, 6);
		expect(breakdown?.materialSubtotalTotal).toBeCloseTo(0.24, 6);
		expect(breakdown?.machineTimeCost).toBeCloseTo(1.75, 6);
		expect(breakdown?.perPartSubtotal).toBeCloseTo(1.99, 6);
		expect(breakdown?.productionSubtotal).toBeCloseTo(1.75, 6);
		expect(breakdown?.minimumOrderAdjustment).toBe(0);
		expect(breakdown?.paymentProcessingFee).toBeCloseTo(0.50271, 6);
		expect(breakdown?.feesSubtotal).toBeCloseTo(5.50271, 6);
		expect(breakdown?.total).toBeCloseTo(7.49271, 6);
	});

	it("scales material and machine totals by quantity", () => {
		const breakdown = calculateQuotePrice({
			volumeMm3: 1_000,
			unit: "mm",
			material: "pla",
			infill: 100,
			quantity: 2,
			sliceMetrics: {
				estimatedPrintTimeSeconds: 1_800,
				filamentUsedGrams: 10,
			},
		});

		expect(breakdown?.materialSubtotalTotal).toBeCloseTo(0.48, 6);
		expect(breakdown?.productionSubtotal).toBeCloseTo(3.5, 6);
		expect(breakdown?.minimumOrderAdjustment).toBe(0);
		expect(breakdown?.total).toBeCloseTo(9.54042, 6);
	});

	it("applies the minimum-order adjustment when setup and production stay below the floor", () => {
		const breakdown = calculateQuotePrice({
			volumeMm3: 1_000,
			unit: "mm",
			material: "pla",
			infill: 100,
			quantity: 1,
			sliceMetrics: {
				estimatedPrintTimeSeconds: 60,
				filamentUsedGrams: 1,
			},
		});

		expect(breakdown?.materialSubtotal).toBeCloseTo(0.024, 6);
		expect(breakdown?.productionSubtotal).toBeCloseTo(0.0583333333, 6);
		expect(breakdown?.minimumOrderAdjustment).toBeCloseTo(0.9176666667, 6);
		expect(breakdown?.total).toBeCloseTo(6.474, 6);
	});

	it("reduces the material subtotal when infill is lowered", () => {
		const fullInfill = calculateQuotePrice({
			volumeMm3: 1_000,
			unit: "mm",
			material: "pla",
			infill: 100,
			quantity: 1,
			sliceMetrics: {
				estimatedPrintTimeSeconds: 1_800,
				filamentUsedGrams: 10,
			},
		});
		const halfInfill = calculateQuotePrice({
			volumeMm3: 1_000,
			unit: "mm",
			material: "pla",
			infill: 50,
			quantity: 1,
			sliceMetrics: {
				estimatedPrintTimeSeconds: 1_800,
				filamentUsedGrams: 10,
			},
		});

		expect(fullInfill?.materialSubtotal).toBeCloseTo(0.24, 6);
		expect(halfInfill?.materialSubtotal).toBeCloseTo(0.12, 6);
		expect(halfInfill?.total).toBeLessThan(fullInfill?.total ?? 0);
	});
});
