import { unitScale } from "$lib/quotePricing";

export type QuoteDimensionsUnit = "mm" | "cm" | "in";

export function parseModelDimensionsMm(
	analysisJson: string | null | undefined,
	unit: QuoteDimensionsUnit
) {
	if (!analysisJson) {
		return null;
	}

	try {
		const parsed = JSON.parse(analysisJson) as {
			sizeX?: number;
			sizeY?: number;
			sizeZ?: number;
		};

		if (!parsed.sizeX || !parsed.sizeY || !parsed.sizeZ) {
			return null;
		}

		const scale = unitScale(unit);

		return [parsed.sizeX, parsed.sizeY, parsed.sizeZ].map((value) => value * scale);
	} catch {
		return null;
	}
}

export function getLargestDimensionMm(dimensionsMm: number[] | null | undefined) {
	if (!dimensionsMm?.length) {
		return null;
	}

	return Math.max(...dimensionsMm);
}

export function exceedsInstantQuoteSizeLimit(args: {
	analysisJson: string | null | undefined;
	unit: QuoteDimensionsUnit;
	maxInstantQuoteDimensionMm: number;
}) {
	const dimensionsMm = parseModelDimensionsMm(args.analysisJson, args.unit);
	const largestDimensionMm = getLargestDimensionMm(dimensionsMm);

	return {
		dimensionsMm,
		largestDimensionMm,
		exceeds: largestDimensionMm != null && largestDimensionMm > args.maxInstantQuoteDimensionMm,
	};
}

export function getInstantQuoteSizeLimitStatusMessage(maxInstantQuoteDimensionMm: number) {
	return `Parts over ${maxInstantQuoteDimensionMm} mm on any side require manual review by our team.`;
}
