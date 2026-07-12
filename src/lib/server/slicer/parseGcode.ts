import fs from "node:fs/promises";

type ParsedValue = {
	value: number | null;
	raw: string | null;
};

export type ParsedGcodeMetadata = {
	estimatedPrintTimeSeconds: number | null;
	estimatedPrintTimeLabel: string | null;
	filamentUsedMm: number | null;
	filamentUsedGrams: number | null;
	filamentCost: number | null;
	raw: Record<string, string | null>;
};

export async function parseGcodeFile(filePath: string): Promise<ParsedGcodeMetadata> {
	const text = await fs.readFile(filePath, "utf8");
	return parseGcodeComments(text);
}

export function parseGcodeComments(text: string): ParsedGcodeMetadata {
	const estimatedTimeRaw = matchValue(
		text,
		/;\s*estimated printing time(?:\s*\([^)]*\))?\s*=\s*(.+)/i
	);
	const filamentUsedMmRaw = matchValue(text, /;\s*(?:total\s+)?filament used\s*\[mm\]\s*=\s*(.+)/i);
	const filamentUsedGramsRaw = matchValue(
		text,
		/;\s*(?:total\s+)?filament used\s*\[g\]\s*=\s*(.+)/i
	);
	const filamentCostRaw = matchValue(text, /;\s*(?:total\s+)?filament cost\s*=\s*(.+)/i);

	return {
		estimatedPrintTimeSeconds: parseDurationSeconds(estimatedTimeRaw),
		estimatedPrintTimeLabel: estimatedTimeRaw,
		filamentUsedMm: parseNumericList(filamentUsedMmRaw).value,
		filamentUsedGrams: parseNumericList(filamentUsedGramsRaw).value,
		filamentCost: parseNumericList(filamentCostRaw).value,
		raw: {
			estimatedPrintTime: estimatedTimeRaw,
			filamentUsedMm: filamentUsedMmRaw,
			filamentUsedGrams: filamentUsedGramsRaw,
			filamentCost: filamentCostRaw,
		},
	};
}

function matchValue(text: string, pattern: RegExp) {
	const match = text.match(pattern);
	return match?.[1]?.trim() ?? null;
}

function parseNumericList(raw: string | null): ParsedValue {
	if (!raw) {
		return { value: null, raw };
	}

	const numbers = raw
		.split(",")
		.map((segment) => segment.replace(/[^0-9.+-]/g, "").trim())
		.filter((segment) => segment.length > 0)
		.map((segment) => Number(segment))
		.filter((value) => Number.isFinite(value));

	if (numbers.length === 0) {
		return { value: null, raw };
	}

	return {
		value: numbers.reduce((sum, value) => sum + value, 0),
		raw,
	};
}

function parseDurationSeconds(raw: string | null) {
	if (!raw) {
		return null;
	}

	const matches = [...raw.matchAll(/(\d+)\s*([dhms])/gi)];
	if (matches.length === 0) {
		return null;
	}

	let totalSeconds = 0;
	for (const [, amountText, unit] of matches) {
		const amount = Number(amountText);
		if (!Number.isFinite(amount)) {
			continue;
		}

		if (unit.toLowerCase() === "d") {
			totalSeconds += amount * 86_400;
		} else if (unit.toLowerCase() === "h") {
			totalSeconds += amount * 3_600;
		} else if (unit.toLowerCase() === "m") {
			totalSeconds += amount * 60;
		} else if (unit.toLowerCase() === "s") {
			totalSeconds += amount;
		}
	}

	return totalSeconds || null;
}
