import { fail } from "@sveltejs/kit";
import { auth, requireAdminPageAccess } from "$lib/server/auth";
import { getMaterialConfig, saveMaterialConfig } from "$lib/server/materialConfigStore";
import { getQuotePricingConfig, saveQuotePricingConfig } from "$lib/server/quotePricingConfig";
import {
	formatPackingBoxesJson,
	getPackingConfig,
	savePackingConfig,
} from "$lib/server/packingConfigStore";
import type { Actions, PageServerLoad } from "./$types";

function toDisplayPercent(value: number) {
	return Number((value * 100).toFixed(4));
}

function parseNumberField(formData: FormData, name: string) {
	const rawValue = String(formData.get(name) ?? "").trim();
	const value = Number(rawValue);

	if (!rawValue || !Number.isFinite(value)) {
		throw new Error(`Enter a valid number for ${name}.`);
	}

	return value;
}

export const load: PageServerLoad = async (event) => {
	requireAdminPageAccess(
		await auth.api.getSession({
			headers: event.request.headers,
		})
	);

	const [quotePricingConfig, packingConfig, materialConfig] = await Promise.all([
		getQuotePricingConfig(),
		getPackingConfig(),
		getMaterialConfig(),
	]);

	return {
		quotePricingConfig: {
			...quotePricingConfig,
			paymentFeeRatePercent: toDisplayPercent(quotePricingConfig.paymentFeeRate),
		},
		packingConfig: {
			itemProtection: {
				paddingMm: packingConfig.itemProtection?.paddingMm ?? 0,
				betweenItemsMm: packingConfig.itemProtection?.betweenItemsMm ?? 0,
			},
			boxProtection: {
				wallClearanceMm: packingConfig.boxProtection?.wallClearanceMm ?? 0,
				topBottomClearanceMm: packingConfig.boxProtection?.topBottomClearanceMm ?? 0,
			},
			packingMaterial: {
				baseWeightGrams: packingConfig.packingMaterial?.baseWeightGrams ?? 0,
				minimumWeightGrams: packingConfig.packingMaterial?.minimumWeightGrams ?? 0,
				voidFillDensityGramsPerLiter:
					packingConfig.packingMaterial?.voidFillDensityGramsPerLiter ?? 0,
			},
			boxesJson: formatPackingBoxesJson(packingConfig.boxes),
		},
		materialConfig,
	};
};

export const actions: Actions = {
	saveQuotePricing: async (event) => {
		requireAdminPageAccess(
			await auth.api.getSession({
				headers: event.request.headers,
			})
		);

		const formData = await event.request.formData();

		try {
			const paymentFeeRatePercent = parseNumberField(formData, "paymentFeeRatePercent");
			const quotePricingConfig = await saveQuotePricingConfig({
				materialMarkup: parseNumberField(formData, "materialMarkup"),
				setupFee: parseNumberField(formData, "setupFee"),
				minimumOrder: parseNumberField(formData, "minimumOrder"),
				machineTimeRatePerHour: parseNumberField(formData, "machineTimeRatePerHour"),
				paymentFeeRate: paymentFeeRatePercent / 100,
				paymentFeeFixed: parseNumberField(formData, "paymentFeeFixed"),
				maxInstantQuoteDimensionMm: parseNumberField(formData, "maxInstantQuoteDimensionMm"),
			});

			return {
				section: "pricing",
				success: true,
				message: "Quote pricing settings saved.",
				quotePricingConfig: {
					...quotePricingConfig,
					paymentFeeRatePercent: toDisplayPercent(quotePricingConfig.paymentFeeRate),
				},
			};
		} catch (error) {
			return fail(400, {
				section: "pricing",
				success: false,
				error: error instanceof Error ? error.message : "Unable to save quote pricing settings.",
			});
		}
	},
	savePackingConfig: async (event) => {
		requireAdminPageAccess(
			await auth.api.getSession({
				headers: event.request.headers,
			})
		);

		const formData = await event.request.formData();

		try {
			const boxesJson = String(formData.get("boxesJson") ?? "").trim();
			const quotePricingConfig = await getQuotePricingConfig();
			const packingConfig = await savePackingConfig({
				itemProtection: {
					paddingMm: parseNumberField(formData, "paddingMm"),
					betweenItemsMm: parseNumberField(formData, "betweenItemsMm"),
				},
				boxProtection: {
					wallClearanceMm: parseNumberField(formData, "wallClearanceMm"),
					topBottomClearanceMm: parseNumberField(formData, "topBottomClearanceMm"),
				},
				packingMaterial: {
					baseWeightGrams: parseNumberField(formData, "baseWeightGrams"),
					minimumWeightGrams: parseNumberField(formData, "minimumWeightGrams"),
					voidFillDensityGramsPerLiter: parseNumberField(formData, "voidFillDensityGramsPerLiter"),
				},
				boxes: JSON.parse(boxesJson),
			});

			return {
				section: "shipping",
				success: true,
				message: "Shipping configuration saved.",
				quotePricingConfig: {
					...quotePricingConfig,
					paymentFeeRatePercent: toDisplayPercent(quotePricingConfig.paymentFeeRate),
				},
				packingConfig: {
					itemProtection: {
						paddingMm: packingConfig.itemProtection?.paddingMm ?? 0,
						betweenItemsMm: packingConfig.itemProtection?.betweenItemsMm ?? 0,
					},
					boxProtection: {
						wallClearanceMm: packingConfig.boxProtection?.wallClearanceMm ?? 0,
						topBottomClearanceMm: packingConfig.boxProtection?.topBottomClearanceMm ?? 0,
					},
					packingMaterial: {
						baseWeightGrams: packingConfig.packingMaterial?.baseWeightGrams ?? 0,
						minimumWeightGrams: packingConfig.packingMaterial?.minimumWeightGrams ?? 0,
						voidFillDensityGramsPerLiter:
							packingConfig.packingMaterial?.voidFillDensityGramsPerLiter ?? 0,
					},
					boxesJson: formatPackingBoxesJson(packingConfig.boxes),
				},
			};
		} catch (error) {
			return fail(400, {
				section: "shipping",
				success: false,
				error: error instanceof Error ? error.message : "Unable to save shipping configuration.",
			});
		}
	},
	saveMaterialConfig: async (event) => {
		requireAdminPageAccess(
			await auth.api.getSession({
				headers: event.request.headers,
			})
		);

		const formData = await event.request.formData();

		try {
			const materialsJson = String(formData.get("materialsJson") ?? "").trim();
			if (!materialsJson) {
				throw new Error("Add at least one material before saving.");
			}

			const [quotePricingConfig, packingConfig, materialConfig] = await Promise.all([
				getQuotePricingConfig(),
				getPackingConfig(),
				saveMaterialConfig(JSON.parse(materialsJson)),
			]);

			return {
				section: "materials",
				success: true,
				message: "Material configuration saved.",
				quotePricingConfig: {
					...quotePricingConfig,
					paymentFeeRatePercent: toDisplayPercent(quotePricingConfig.paymentFeeRate),
				},
				packingConfig: {
					itemProtection: {
						paddingMm: packingConfig.itemProtection?.paddingMm ?? 0,
						betweenItemsMm: packingConfig.itemProtection?.betweenItemsMm ?? 0,
					},
					boxProtection: {
						wallClearanceMm: packingConfig.boxProtection?.wallClearanceMm ?? 0,
						topBottomClearanceMm: packingConfig.boxProtection?.topBottomClearanceMm ?? 0,
					},
					packingMaterial: {
						baseWeightGrams: packingConfig.packingMaterial?.baseWeightGrams ?? 0,
						minimumWeightGrams: packingConfig.packingMaterial?.minimumWeightGrams ?? 0,
						voidFillDensityGramsPerLiter:
							packingConfig.packingMaterial?.voidFillDensityGramsPerLiter ?? 0,
					},
					boxesJson: formatPackingBoxesJson(packingConfig.boxes),
				},
				materialConfig,
			};
		} catch (error) {
			return fail(400, {
				section: "materials",
				success: false,
				error: error instanceof Error ? error.message : "Unable to save material configuration.",
			});
		}
	},
};
