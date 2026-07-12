import defaultMaterials, { type MaterialCatalog, type MaterialId } from "./materials";

export function getPrintPrice(
	modelVolume: number,
	material: MaterialId,
	materials: MaterialCatalog = defaultMaterials
) {
	const materialPrice = materials[material]?.pricePerMm3;
	if (materialPrice == null) {
		throw new Error(`Unknown material "${material}".`);
	}
	return modelVolume * materialPrice;
}

export function pluralize(count: number, word: string, localeAware = true) {
	const countPluralized = localeAware ? count.toLocaleString() : count.toString();
	const wordPluralized = count === 1 ? word : word + "s";
	return `${countPluralized} ${wordPluralized}`;
}
