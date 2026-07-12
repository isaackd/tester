import { describe, expect, it } from "vitest";
import { RotationType } from "binpackingjs/3d";

import { selectBestPackingBox } from "../../src/lib/server/packing";

const noPackingConfig = {
	itemProtection: {
		paddingMm: 0,
		betweenItemsMm: 0,
	},
	boxProtection: {
		wallClearanceMm: 0,
		topBottomClearanceMm: 0,
	},
	packingMaterial: {
		baseWeightGrams: 0,
		minimumWeightGrams: 0,
		voidFillDensityGramsPerLiter: 0,
	},
} as const;

describe("selectBestPackingBox", () => {
	it("picks the smallest offered box that fits every item", () => {
		const result = selectBestPackingBox({
			items: [
				{ id: "cube-a", width: 9, height: 9, depth: 9 },
				{ id: "cube-b", width: 9, height: 9, depth: 9 },
			],
			boxes: [
				{ id: "small", widthMm: 10, heightMm: 10, depthMm: 10 },
				{ id: "medium", widthMm: 20, heightMm: 20, depthMm: 20 },
				{ id: "large", widthMm: 25, heightMm: 25, depthMm: 25 },
			],
			packingConfig: noPackingConfig,
		});

		expect(result.bestOption?.box.id).toBe("medium");
		expect(result.bestOption?.fits).toBe(true);
		expect(result.bestOption?.packedItemCount).toBe(2);
		expect(result.bestOption?.unfitItemIds).toEqual([]);
		expect(result.evaluations.map((evaluation) => [evaluation.box.id, evaluation.fits])).toEqual([
			["small", false],
			["medium", true],
			["large", true],
		]);
	});

	it("expands item quantities before packing", () => {
		const result = selectBestPackingBox({
			items: [{ id: "part", width: 4, height: 4, depth: 4, quantity: 3 }],
			boxes: [
				{ id: "tight", widthMm: 8, heightMm: 4, depthMm: 8 },
				{ id: "roomy", widthMm: 12, heightMm: 4, depthMm: 8 },
			],
			packingConfig: noPackingConfig,
		});

		expect(result.totalItemCount).toBe(3);
		expect(result.bestOption?.box.id).toBe("tight");
		expect(result.bestOption?.placements).toHaveLength(3);
		expect(
			result.bestOption?.placements.map((placement) => placement.quantityIndex).sort()
		).toEqual([0, 1, 2]);
		expect(result.bestOption?.combinedDimensions).toEqual({
			width: 8,
			height: 4,
			depth: 8,
		});
	});

	it("returns no best option when nothing fits", () => {
		const result = selectBestPackingBox({
			items: [{ id: "oversized", width: 30, height: 10, depth: 10 }],
			boxes: [{ id: "small", widthMm: 20, heightMm: 20, depthMm: 20 }],
			packingConfig: noPackingConfig,
		});

		expect(result.bestOption).toBeNull();
		expect(result.evaluations[0]).toMatchObject({
			fits: false,
			unfitItemIds: ["oversized"],
		});
	});

	it("passes rotation rules through to binpackingjs", () => {
		const unrestricted = selectBestPackingBox({
			items: [{ id: "rotating-part", width: 6, height: 4, depth: 2 }],
			boxes: [{ id: "flat-box", widthMm: 4, heightMm: 6, depthMm: 2 }],
			packingConfig: noPackingConfig,
		});

		const restricted = selectBestPackingBox({
			items: [
				{
					id: "fragile-part",
					width: 6,
					height: 4,
					depth: 2,
					allowedRotations: [RotationType.WHD],
				},
			],
			boxes: [{ id: "flat-box", widthMm: 4, heightMm: 6, depthMm: 2 }],
			packingConfig: noPackingConfig,
		});

		expect(unrestricted.bestOption?.fits).toBe(true);
		expect(restricted.bestOption).toBeNull();
	});

	it("adds estimated packing material weight when selecting boxes", () => {
		const result = selectBestPackingBox({
			items: [{ id: "part", width: 10, height: 10, depth: 10, weightGrams: 90 }],
			boxes: [
				{ id: "too-light", widthMm: 20, heightMm: 20, depthMm: 20, maxWeightGrams: 109 },
				{ id: "works", widthMm: 20, heightMm: 20, depthMm: 20, maxWeightGrams: 110 },
			],
			packingConfig: {
				itemProtection: noPackingConfig.itemProtection,
				boxProtection: noPackingConfig.boxProtection,
				packingMaterial: {
					baseWeightGrams: 20,
					minimumWeightGrams: 20,
					voidFillDensityGramsPerLiter: 0,
				},
			},
		});

		expect(result.bestOption?.box.id).toBe("works");
		expect(result.evaluations.map((evaluation) => [evaluation.box.id, evaluation.fits])).toEqual([
			["too-light", false],
			["works", true],
		]);
		expect(result.bestOption?.estimatedPackingMaterialWeightGrams).toBe(20);
	});

	it("pads item dimensions by the configured item protection", () => {
		const result = selectBestPackingBox({
			items: [{ id: "part", width: 10, height: 10, depth: 10 }],
			boxes: [
				{ id: "exact", widthMm: 10, heightMm: 10, depthMm: 10 },
				{ id: "protected", widthMm: 13, heightMm: 13, depthMm: 13 },
			],
			packingConfig: {
				itemProtection: {
					paddingMm: 1,
					betweenItemsMm: 1,
				},
				boxProtection: noPackingConfig.boxProtection,
				packingMaterial: noPackingConfig.packingMaterial,
			},
		});

		expect(result.bestOption?.box.id).toBe("protected");
		expect(result.evaluations.map((evaluation) => [evaluation.box.id, evaluation.fits])).toEqual([
			["exact", false],
			["protected", true],
		]);
		expect(result.bestOption?.placements[0]?.dimension).toEqual([13, 13, 13]);
	});

	it("reduces usable space by the configured box protection", () => {
		const result = selectBestPackingBox({
			items: [{ id: "part", width: 10, height: 10, depth: 10 }],
			boxes: [
				{ id: "snug", widthMm: 11, heightMm: 11, depthMm: 11 },
				{ id: "cleared", widthMm: 14, heightMm: 14, depthMm: 14 },
			],
			packingConfig: {
				itemProtection: noPackingConfig.itemProtection,
				boxProtection: {
					wallClearanceMm: 1,
					topBottomClearanceMm: 1,
				},
				packingMaterial: noPackingConfig.packingMaterial,
			},
		});

		expect(result.bestOption?.box.id).toBe("cleared");
		expect(result.bestOption?.usableBoxVolume).toBe(12 * 12 * 12);
		expect(result.bestOption?.usableBoxDimensions).toEqual({
			width: 12,
			height: 12,
			depth: 12,
		});
	});

	it("uses void fill density to estimate packing material weight", () => {
		const result = selectBestPackingBox({
			items: [{ id: "part", width: 10, height: 10, depth: 10 }],
			boxes: [{ id: "roomy", widthMm: 20, heightMm: 20, depthMm: 20 }],
			packingConfig: {
				itemProtection: noPackingConfig.itemProtection,
				boxProtection: noPackingConfig.boxProtection,
				packingMaterial: {
					baseWeightGrams: 10,
					minimumWeightGrams: 10,
					voidFillDensityGramsPerLiter: 1000,
				},
			},
		});

		expect(result.bestOption?.estimatedPackingMaterialWeightGrams).toBeCloseTo(17);
		expect(result.bestOption?.utilization).toBeCloseTo(0.125);
	});
});
