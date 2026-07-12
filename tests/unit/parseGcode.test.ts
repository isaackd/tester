import { describe, expect, it } from "vitest";

import { parseGcodeComments } from "../../src/lib/server/slicer/parseGcode";

describe("parseGcodeComments", () => {
	it("parses complete gcode metadata comments", () => {
		const parsed = parseGcodeComments(`; estimated printing time (normal mode) = 1h 2m 3s
; total filament used [mm] = 1234.5
; total filament used [g] = 67.89
; total filament cost = 4.56
G1 X0 Y0
`);

		expect(parsed).toEqual({
			estimatedPrintTimeSeconds: 3_723,
			estimatedPrintTimeLabel: "1h 2m 3s",
			filamentUsedMm: 1_234.5,
			filamentUsedGrams: 67.89,
			filamentCost: 4.56,
			raw: {
				estimatedPrintTime: "1h 2m 3s",
				filamentUsedMm: "1234.5",
				filamentUsedGrams: "67.89",
				filamentCost: "4.56",
			},
		});
	});

	it("sums comma-separated numeric lists and mixed duration units", () => {
		const parsed = parseGcodeComments(`; estimated printing time = 1d 2h 3m 4s
; filament used [mm] = 120.5, 30.25, 9.25
; filament used [g] = 2.5g, 3.5g
; filament cost = 1.25, 0.75
`);

		expect(parsed.estimatedPrintTimeSeconds).toBe(93_784);
		expect(parsed.filamentUsedMm).toBeCloseTo(160, 6);
		expect(parsed.filamentUsedGrams).toBeCloseTo(6, 6);
		expect(parsed.filamentCost).toBeCloseTo(2, 6);
	});

	it("returns null fields when metadata is missing or malformed", () => {
		const parsed = parseGcodeComments(`; estimated printing time = soon
; filament used [mm] = none
; filament used [g] = ???
G1 X0 Y0
`);

		expect(parsed.estimatedPrintTimeSeconds).toBeNull();
		expect(parsed.estimatedPrintTimeLabel).toBe("soon");
		expect(parsed.filamentUsedMm).toBeNull();
		expect(parsed.filamentUsedGrams).toBeNull();
		expect(parsed.filamentCost).toBeNull();
		expect(parsed.raw).toEqual({
			estimatedPrintTime: "soon",
			filamentUsedMm: "none",
			filamentUsedGrams: "???",
			filamentCost: null,
		});
	});
});
