import type { MaterialConfig, MaterialId } from "$lib/materials";
import type { Unit } from "$lib/quotePricing";

export type Dimensions = {
	x: number;
	y: number;
	z: number;
};

export type ColorChoice = {
	label: string;
	hex: string;
	note?: string;
};

export type ShippingAddress = {
	name: string;
	organization?: string;
	address_line_1: string;
	address_line_2?: string;
	city_locality: string;
	state_province: string;
	postal_code: string;
	country_code: "CA";
	phone?: string;
	email?: string;
};

export type ShippingParcel = {
	length: number;
	width: number;
	height: number;
	weight: number;
	distance_unit: "cm" | "in";
	mass_unit: "kg" | "lb";
};

export type ShippingRate = {
	objectId: string;
	provider: string;
	amount: string;
	currency: string;
	amountLocal: string;
	currencyLocal: string;
	servicelevel: {
		name?: string;
		token?: string;
		terms?: string;
		extendedToken?: string;
	};
	estimatedDays?: number;
	durationTerms?: string;
	arrivesBy?: string;
	attributes: string[];
	messages?: { source?: string; code?: string; text?: string }[];
};

export type ShippingRatesResponse = {
	success: boolean;
	error?: string;
	result?: {
		carriersRequested: { carrier: string; carrierName?: string; accountId: string }[];
		shipmentMessages: { source?: string; code?: string; text?: string }[];
		rates: ShippingRate[];
	};
};

export type ShippingAddressValidationResponse = {
	success: boolean;
	error?: string;
	result?: {
		analysis: {
			validation_result: {
				value: string;
				reasons: { code?: string; description?: string }[];
			};
		};
		recommended_address?: {
			complete_address?: string;
		};
	};
};

export type QuotePageData = {
	quote: {
		publicId: string;
		status: "quoted" | "needs_review";
		unit: Unit;
		material: MaterialId;
		finish?: string | null;
		notes?: string | null;
		quantity: number;
		infill: number;
		model: {
			id: string;
			originalFileName: string;
			volumeMm3: number;
			analysisJson?: string | null;
		};
	};
	pricing: {
		total: number;
	} | null;
	shipping: {
		pickupAddress: ShippingAddress;
		parcel: ShippingParcel | null;
		quoteQuantity: number;
	};
	reviewMessage?: string | null;
	signInPath: string;
	materialConfig: MaterialConfig;
	savedFulfillment?: {
		fulfillmentMethod: "delivery" | "pickup";
		address?: ShippingAddress;
		selectedRateObjectId?: string;
	} | null;
	isSignedIn: boolean;
};

export type DeliveryAddressState = ShippingAddress;

export function formatShippingCurrency(amount: string, currency: string) {
	const value = Number(amount);

	if (!Number.isFinite(value)) {
		return `${amount} ${currency}`;
	}

	return new Intl.NumberFormat("en-CA", {
		style: "currency",
		currency,
	}).format(value);
}

export function formatPickupAddress(address: ShippingAddress) {
	return [
		address.address_line_1,
		address.address_line_2,
		`${address.city_locality}, ${address.state_province} ${address.postal_code}`,
	]
		.filter(Boolean)
		.join(", ");
}

export function formatTransitTime(rate: ShippingRate) {
	if (rate.estimatedDays != null) {
		return `${rate.estimatedDays} business day${rate.estimatedDays === 1 ? "" : "s"}`;
	}

	return "Transit time unavailable";
}
