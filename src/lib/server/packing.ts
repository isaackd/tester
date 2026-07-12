import { pack3D, type RotationType } from "binpackingjs/3d";
import packingConfigJson from "./packingConfig.json";
import { z } from "zod";

export type PackingItem = {
	id: string;
	// All dimensions are in millimetres.
	width: number;
	height: number;
	depth: number;
	quantity?: number;
	weightGrams?: number;
	allowedRotations?: readonly RotationType[];
};

export type PackingBox = {
	id: string;
	name?: string;
	// All dimensions are in millimetres.
	widthMm: number;
	heightMm: number;
	depthMm: number;
	maxWeightGrams?: number;
};

export type ItemProtectionConfig = {
	paddingMm: number;
	betweenItemsMm: number;
};

export type BoxProtectionConfig = {
	wallClearanceMm: number;
	topBottomClearanceMm: number;
};

export type PackingMaterialConfig = {
	baseWeightGrams: number;
	minimumWeightGrams: number;
	voidFillDensityGramsPerLiter: number;
};

export type PackingConfig = {
	itemProtection?: Partial<ItemProtectionConfig>;
	boxProtection?: Partial<BoxProtectionConfig>;
	packingMaterial?: Partial<PackingMaterialConfig>;
	boxes: readonly PackingBox[];
};

const packingBoxSchema = z.object({
	id: z.string().trim().min(1),
	name: z.string().trim().min(1).optional(),
	widthMm: z.number().finite().positive(),
	heightMm: z.number().finite().positive(),
	depthMm: z.number().finite().positive(),
	maxWeightGrams: z.number().finite().positive().optional(),
});

const packingConfigSchema = z.object({
	itemProtection: z
		.object({
			paddingMm: z.number().finite().min(0),
			betweenItemsMm: z.number().finite().min(0),
		})
		.partial()
		.optional(),
	boxProtection: z
		.object({
			wallClearanceMm: z.number().finite().min(0),
			topBottomClearanceMm: z.number().finite().min(0),
		})
		.partial()
		.optional(),
	packingMaterial: z
		.object({
			baseWeightGrams: z.number().finite().min(0),
			minimumWeightGrams: z.number().finite().min(0),
			voidFillDensityGramsPerLiter: z.number().finite().min(0),
		})
		.partial()
		.optional(),
	boxes: z.array(packingBoxSchema),
});

export const defaultPackingConfig = packingConfigJson as PackingConfig;
export const defaultPackingBoxes = defaultPackingConfig.boxes;

const defaultItemProtectionConfig: ItemProtectionConfig = {
	paddingMm: 0,
	betweenItemsMm: 0,
};

const defaultBoxProtectionConfig: BoxProtectionConfig = {
	wallClearanceMm: 0,
	topBottomClearanceMm: 0,
};

const defaultPackingMaterialConfig: PackingMaterialConfig = {
	baseWeightGrams: 0,
	minimumWeightGrams: 0,
	voidFillDensityGramsPerLiter: 0,
};

function normalizeItemProtectionConfig(
	config?: Partial<ItemProtectionConfig> | null
): ItemProtectionConfig {
	const paddingMm = config?.paddingMm ?? defaultItemProtectionConfig.paddingMm;
	const betweenItemsMm = config?.betweenItemsMm ?? defaultItemProtectionConfig.betweenItemsMm;

	if (!Number.isFinite(paddingMm) || paddingMm < 0) {
		throw new Error("Item protection paddingMm must be zero or greater.");
	}

	if (!Number.isFinite(betweenItemsMm) || betweenItemsMm < 0) {
		throw new Error("Item protection betweenItemsMm must be zero or greater.");
	}

	return {
		paddingMm,
		betweenItemsMm,
	};
}

function normalizeBoxProtectionConfig(
	config?: Partial<BoxProtectionConfig> | null
): BoxProtectionConfig {
	const wallClearanceMm = config?.wallClearanceMm ?? defaultBoxProtectionConfig.wallClearanceMm;
	const topBottomClearanceMm =
		config?.topBottomClearanceMm ?? defaultBoxProtectionConfig.topBottomClearanceMm;

	if (!Number.isFinite(wallClearanceMm) || wallClearanceMm < 0) {
		throw new Error("Box protection wallClearanceMm must be zero or greater.");
	}

	if (!Number.isFinite(topBottomClearanceMm) || topBottomClearanceMm < 0) {
		throw new Error("Box protection topBottomClearanceMm must be zero or greater.");
	}

	return {
		wallClearanceMm,
		topBottomClearanceMm,
	};
}

function normalizePackingMaterialConfig(
	config?: Partial<PackingMaterialConfig> | null
): PackingMaterialConfig {
	const baseWeightGrams = config?.baseWeightGrams ?? defaultPackingMaterialConfig.baseWeightGrams;
	const minimumWeightGrams =
		config?.minimumWeightGrams ?? defaultPackingMaterialConfig.minimumWeightGrams;
	const voidFillDensityGramsPerLiter =
		config?.voidFillDensityGramsPerLiter ??
		defaultPackingMaterialConfig.voidFillDensityGramsPerLiter;

	if (!Number.isFinite(baseWeightGrams) || baseWeightGrams < 0) {
		throw new Error("Packing material baseWeightGrams must be zero or greater.");
	}

	if (!Number.isFinite(minimumWeightGrams) || minimumWeightGrams < 0) {
		throw new Error("Packing material minimumWeightGrams must be zero or greater.");
	}

	if (!Number.isFinite(voidFillDensityGramsPerLiter) || voidFillDensityGramsPerLiter < 0) {
		throw new Error("Packing material voidFillDensityGramsPerLiter must be zero or greater.");
	}

	return {
		baseWeightGrams,
		minimumWeightGrams,
		voidFillDensityGramsPerLiter,
	};
}

export function parsePackingConfig(raw: unknown): PackingConfig {
	return packingConfigSchema.parse(raw) as PackingConfig;
}

export function formatPackingBoxesJson(boxes: readonly PackingBox[]) {
	return JSON.stringify(boxes, null, "\t");
}

export type PackedItemPlacement = {
	itemId: string;
	quantityIndex: number;
	position: readonly [number, number, number];
	dimension: readonly [number, number, number];
	rotationType: RotationType;
};

export type PackedDimensions = {
	width: number;
	height: number;
	depth: number;
};

export type PackingBoxEvaluation = {
	box: PackingBox;
	fits: boolean;
	packedItemCount: number;
	totalItemCount: number;
	unfitItemIds: string[];
	boxVolume: number;
	usableBoxVolume: number;
	usableBoxDimensions: PackedDimensions;
	packedItemVolume: number;
	utilization: number;
	estimatedPackingMaterialWeightGrams: number;
	totalPackedWeightGrams: number;
	placements: PackedItemPlacement[];
	combinedDimensions: PackedDimensions | null;
};

export type PackingSelection = {
	bestOption: PackingBoxEvaluation | null;
	evaluations: PackingBoxEvaluation[];
	totalItemCount: number;
	totalItemVolume: number;
};

type ExpandedPackingItem = {
	itemId: string;
	quantityIndex: number;
	width: number;
	height: number;
	depth: number;
	weightGrams: number;
	allowedRotations?: readonly RotationType[];
};

function assertPositiveNumber(value: number, label: string) {
	if (!Number.isFinite(value) || value <= 0) {
		throw new Error(`${label} must be a positive number.`);
	}
}

function getVolume(width: number, height: number, depth: number) {
	return width * height * depth;
}

function getPackingMaterialWeightGrams(
	voidVolumeMm3: number,
	packingMaterial: PackingMaterialConfig
) {
	const voidVolumeLiters = voidVolumeMm3 / 1_000_000;
	return Math.max(
		packingMaterial.minimumWeightGrams,
		packingMaterial.baseWeightGrams +
			voidVolumeLiters * packingMaterial.voidFillDensityGramsPerLiter
	);
}

function expandItems(items: readonly PackingItem[], itemProtection: ItemProtectionConfig) {
	const expanded: ExpandedPackingItem[] = [];
	const dimensionBufferMm = itemProtection.paddingMm * 2 + itemProtection.betweenItemsMm;

	for (const item of items) {
		assertPositiveNumber(item.width, `Item "${item.id}" width`);
		assertPositiveNumber(item.height, `Item "${item.id}" height`);
		assertPositiveNumber(item.depth, `Item "${item.id}" depth`);

		const quantity = item.quantity ?? 1;
		if (!Number.isInteger(quantity) || quantity <= 0) {
			throw new Error(`Item "${item.id}" quantity must be a positive integer.`);
		}

		const weightGrams = item.weightGrams ?? 1;
		if (!Number.isFinite(weightGrams) || weightGrams < 0) {
			throw new Error(`Item "${item.id}" weightGrams must be zero or greater.`);
		}

		for (let quantityIndex = 0; quantityIndex < quantity; quantityIndex += 1) {
			expanded.push({
				itemId: item.id,
				quantityIndex,
				width: item.width + dimensionBufferMm,
				height: item.height + dimensionBufferMm,
				depth: item.depth + dimensionBufferMm,
				weightGrams,
				allowedRotations: item.allowedRotations,
			});
		}
	}

	return expanded;
}

function compareBoxEvaluations(a: PackingBoxEvaluation, b: PackingBoxEvaluation) {
	return (
		a.boxVolume - b.boxVolume ||
		b.utilization - a.utilization ||
		Math.max(a.box.widthMm, a.box.heightMm, a.box.depthMm) -
			Math.max(b.box.widthMm, b.box.heightMm, b.box.depthMm) ||
		a.box.id.localeCompare(b.box.id)
	);
}

function getCombinedPackedDimensions(
	placements: readonly PackedItemPlacement[]
): PackedDimensions | null {
	if (placements.length === 0) {
		return null;
	}

	let minX = Number.POSITIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	let minZ = Number.POSITIVE_INFINITY;
	let maxX = Number.NEGATIVE_INFINITY;
	let maxY = Number.NEGATIVE_INFINITY;
	let maxZ = Number.NEGATIVE_INFINITY;

	for (const placement of placements) {
		const [x, y, z] = placement.position;
		const [width, height, depth] = placement.dimension;

		minX = Math.min(minX, x);
		minY = Math.min(minY, y);
		minZ = Math.min(minZ, z);
		maxX = Math.max(maxX, x + width);
		maxY = Math.max(maxY, y + height);
		maxZ = Math.max(maxZ, z + depth);
	}

	return {
		width: maxX - minX,
		height: maxY - minY,
		depth: maxZ - minZ,
	};
}

function getUsableBoxDimensions(box: PackingBox, boxProtection: BoxProtectionConfig) {
	return {
		width: box.widthMm - boxProtection.wallClearanceMm * 2,
		height: box.heightMm - boxProtection.topBottomClearanceMm * 2,
		depth: box.depthMm - boxProtection.wallClearanceMm * 2,
	};
}

function evaluateBox(
	box: PackingBox,
	items: readonly ExpandedPackingItem[],
	boxProtection: BoxProtectionConfig,
	packingMaterial: PackingMaterialConfig
): PackingBoxEvaluation {
	assertPositiveNumber(box.widthMm, `Box "${box.id}" widthMm`);
	assertPositiveNumber(box.heightMm, `Box "${box.id}" heightMm`);
	assertPositiveNumber(box.depthMm, `Box "${box.id}" depthMm`);

	const totalItemWeightGrams = items.reduce((sum, item) => sum + item.weightGrams, 0);
	const maxWeightGrams = box.maxWeightGrams ?? Number.MAX_SAFE_INTEGER;

	if (!Number.isFinite(maxWeightGrams) || maxWeightGrams < 0) {
		throw new Error(`Box "${box.id}" maxWeightGrams must be zero or greater.`);
	}

	const usableDimensions = getUsableBoxDimensions(box, boxProtection);
	const boxVolume = getVolume(box.widthMm, box.heightMm, box.depthMm);
	const usableBoxVolume =
		usableDimensions.width > 0 && usableDimensions.height > 0 && usableDimensions.depth > 0
			? getVolume(usableDimensions.width, usableDimensions.height, usableDimensions.depth)
			: 0;

	if (usableBoxVolume === 0) {
		return {
			box,
			fits: false,
			packedItemCount: 0,
			totalItemCount: items.length,
			unfitItemIds: [...new Set(items.map((item) => item.itemId))],
			boxVolume,
			usableBoxVolume,
			usableBoxDimensions: usableDimensions,
			packedItemVolume: 0,
			utilization: 0,
			estimatedPackingMaterialWeightGrams: 0,
			totalPackedWeightGrams: 0,
			placements: [],
			combinedDimensions: null,
		};
	}

	const packResult = pack3D({
		bins: [
			{
				name: box.name ?? box.id,
				width: usableDimensions.width,
				height: usableDimensions.height,
				depth: usableDimensions.depth,
				maxWeight: maxWeightGrams,
			},
		],
		items: items.map((item) => ({
			name: `${item.itemId}#${item.quantityIndex + 1}`,
			width: item.width,
			height: item.height,
			depth: item.depth,
			weight: item.weightGrams,
			allowedRotations: item.allowedRotations,
		})),
	});

	const packedBin = packResult.packedBins[0];
	const placements =
		packedBin?.items.map((packedItem) => {
			const [itemId, quantityMarker] = packedItem.sourceItem.name.split("#");
			return {
				itemId,
				quantityIndex: Math.max(0, Number(quantityMarker) - 1),
				position: packedItem.position,
				dimension: packedItem.dimension,
				rotationType: packedItem.rotationType,
			};
		}) ?? [];

	const packedItemVolume = placements.reduce((sum, placement) => {
		return sum + getVolume(...placement.dimension);
	}, 0);
	const combinedDimensions = getCombinedPackedDimensions(placements);
	const voidVolume = Math.max(0, usableBoxVolume - packedItemVolume);
	const estimatedPackingMaterialWeightGrams = getPackingMaterialWeightGrams(
		voidVolume,
		packingMaterial
	);
	const totalPackedWeightGrams = totalItemWeightGrams + estimatedPackingMaterialWeightGrams;
	const fits =
		packResult.unfitItems.length === 0 &&
		placements.length === items.length &&
		totalPackedWeightGrams <= maxWeightGrams;

	return {
		box,
		fits,
		packedItemCount: placements.length,
		totalItemCount: items.length,
		unfitItemIds: packResult.unfitItems.map((item) => item.name.split("#")[0] ?? item.name),
		boxVolume,
		usableBoxVolume,
		usableBoxDimensions: usableDimensions,
		packedItemVolume,
		utilization: usableBoxVolume === 0 ? 0 : packedItemVolume / usableBoxVolume,
		estimatedPackingMaterialWeightGrams,
		totalPackedWeightGrams,
		placements,
		combinedDimensions,
	};
}

export function selectBestPackingBox(args: {
	items: readonly PackingItem[];
	boxes?: readonly PackingBox[];
	packingConfig?: {
		itemProtection?: Partial<ItemProtectionConfig>;
		boxProtection?: Partial<BoxProtectionConfig>;
		packingMaterial?: Partial<PackingMaterialConfig>;
	};
}): PackingSelection {
	if (args.items.length === 0) {
		throw new Error("At least one item is required to calculate packing.");
	}

	const offeredPackingConfig = defaultPackingConfig;
	const boxes = args.boxes ?? defaultPackingBoxes;
	const itemProtection = normalizeItemProtectionConfig(
		args.packingConfig?.itemProtection ?? offeredPackingConfig.itemProtection
	);
	const boxProtection = normalizeBoxProtectionConfig(
		args.packingConfig?.boxProtection ?? offeredPackingConfig.boxProtection
	);
	const packingMaterial = normalizePackingMaterialConfig(
		args.packingConfig?.packingMaterial ?? offeredPackingConfig.packingMaterial
	);

	if (boxes.length === 0) {
		throw new Error("At least one box is required to calculate packing.");
	}

	const expandedItems = expandItems(args.items, itemProtection);
	const evaluations = boxes.map((box) =>
		evaluateBox(box, expandedItems, boxProtection, packingMaterial)
	);
	const fittingOptions = evaluations
		.filter((evaluation) => evaluation.fits)
		.sort(compareBoxEvaluations);
	const totalItemVolume = expandedItems.reduce((sum, item) => {
		return sum + getVolume(item.width, item.height, item.depth);
	}, 0);

	return {
		bestOption: fittingOptions[0] ?? null,
		evaluations,
		totalItemCount: expandedItems.length,
		totalItemVolume,
	};
}
