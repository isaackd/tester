import { describe, expect, it } from "vitest";

import {
	exceedsInstantQuoteSizeLimit,
	getInstantQuoteSizeLimitStatusMessage,
	parseModelDimensionsMm,
} from "../../src/lib/server/quote/instantQuoteSize";

describe("parseModelDimensionsMm", () => {
	it("converts stored model dimensions to millimetres for the selected unit", () => {
		const dimensionsMm = parseModelDimensionsMm(
			JSON.stringify({ sizeX: 2, sizeY: 3, sizeZ: 4 }),
			"cm"
		);

		expect(dimensionsMm).toEqual([20, 30, 40]);
	});

	it("returns null for missing or invalid analysis json", () => {
		expect(parseModelDimensionsMm(null, "mm")).toBeNull();
		expect(parseModelDimensionsMm("{}", "mm")).toBeNull();
		expect(parseModelDimensionsMm("not json", "mm")).toBeNull();
	});
});

describe("exceedsInstantQuoteSizeLimit", () => {
	it("flags models with a side above the configured max dimension", () => {
		const result = exceedsInstantQuoteSizeLimit({
			analysisJson: JSON.stringify({ sizeX: 601, sizeY: 100, sizeZ: 100 }),
			unit: "mm",
			maxInstantQuoteDimensionMm: 600,
		});

		expect(result.exceeds).toBe(true);
		expect(result.largestDimensionMm).toBe(601);
	});

	it("allows models at or below the configured max dimension", () => {
		const result = exceedsInstantQuoteSizeLimit({
			analysisJson: JSON.stringify({ sizeX: 600, sizeY: 100, sizeZ: 100 }),
			unit: "mm",
			maxInstantQuoteDimensionMm: 600,
		});

		expect(result.exceeds).toBe(false);
		expect(result.largestDimensionMm).toBe(600);
	});
});

describe("getInstantQuoteSizeLimitStatusMessage", () => {
	it("formats a clear manual review message", () => {
		expect(getInstantQuoteSizeLimitStatusMessage(600)).toBe(
			"Parts over 600 mm on any side require manual review by our team."
		);
	});
});
