import type { MaterialDefinition } from "$lib/materials";

export type MaterialColorChoice = {
	label: string;
	hex: string;
};

const fallbackPalette: MaterialColorChoice[] = [
	{ label: "White", hex: "#f8fafc" },
	{ label: "Black", hex: "#0a0a0a" },
	{ label: "Gray", hex: "#94a3b8" },
];

export function getMaterialPalette(
	material?: Pick<MaterialDefinition, "extra"> | null
): MaterialColorChoice[] {
	const colors = material?.extra.availableColors ?? [];
	if (colors.length === 0) {
		return fallbackPalette;
	}

	return colors.map((color) => ({
		label: color.name,
		hex: color.hex,
	}));
}
