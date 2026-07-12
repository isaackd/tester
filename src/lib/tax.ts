const CANADA_TAX_RATES = {
	AB: 0.05,
	BC: 0.05,
	MB: 0.05,
	NB: 0.15,
	NL: 0.15,
	NS: 0.14,
	NT: 0.05,
	NU: 0.05,
	ON: 0.13,
	PE: 0.15,
	QC: 0.05,
	SK: 0.05,
	YT: 0.05,
} as const;

export const PICKUP_TAX_LOCATION = {
	countryCode: "CA",
	provinceCode: "ON",
} as const;

export function normalizeTaxProvince(provinceCode: string | null | undefined) {
	const normalized = provinceCode?.trim().toUpperCase();
	return normalized ? normalized : null;
}

export function getTaxRate(args: { countryCode?: string | null; provinceCode?: string | null }) {
	if (args.countryCode?.trim().toUpperCase() !== "CA") {
		return 0;
	}

	const provinceCode = normalizeTaxProvince(args.provinceCode);
	if (!provinceCode) {
		return 0;
	}

	return CANADA_TAX_RATES[provinceCode as keyof typeof CANADA_TAX_RATES] ?? 0;
}

export function calculateTaxAmounts(args: {
	subtotalAmount: number;
	shippingAmount?: number | null;
	countryCode?: string | null;
	provinceCode?: string | null;
}) {
	const subtotalAmount = Math.max(0, Math.round(args.subtotalAmount));
	const shippingAmount = Math.max(0, Math.round(args.shippingAmount ?? 0));
	const taxRate = getTaxRate(args);
	const taxableAmount = subtotalAmount + shippingAmount;
	const taxAmount = Math.round(taxableAmount * taxRate);
	const totalAmount = taxableAmount + taxAmount;

	return {
		subtotalAmount,
		shippingAmount,
		taxRate,
		taxAmount,
		totalAmount,
		taxProvince: taxRate > 0 ? normalizeTaxProvince(args.provinceCode) : null,
	};
}

export function getTaxLocationForFulfillment(args: {
	fulfillmentMethod?: "delivery" | "pickup" | null;
	countryCode?: string | null;
	provinceCode?: string | null;
}) {
	if (args.fulfillmentMethod === "pickup") {
		return PICKUP_TAX_LOCATION;
	}

	return {
		countryCode: args.countryCode?.trim().toUpperCase() || null,
		provinceCode: normalizeTaxProvince(args.provinceCode),
	};
}
