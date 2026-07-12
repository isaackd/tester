import type { Rate, ShipmentCreateRequest } from "shippo";
import { z } from "zod";
import { getShippoSdkClient, isShippoTestToken } from "./shippo";

const supportedCarrierTokens = ["canada_post", "fedex", "ups"] as const;
const supportedCanadianProvinceCodes = [
	"AB",
	"BC",
	"MB",
	"NB",
	"NL",
	"NS",
	"NT",
	"NU",
	"ON",
	"PE",
	"QC",
	"SK",
	"YT",
] as const;
const canadianPostalCodePattern = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/i;

export function normalizeCanadianPostalCode(value: string) {
	return value.replace(/\s+/g, "").trim().toUpperCase();
}

const optionalTrimmedString = (maxLength: number) =>
	z.preprocess((value) => {
		if (typeof value !== "string") {
			return value;
		}

		const trimmed = value.trim();
		return trimmed === "" ? undefined : trimmed;
	}, z.string().max(maxLength).optional());

const optionalEmailString = z.preprocess((value) => {
	if (typeof value !== "string") {
		return value;
	}

	const trimmed = value.trim();
	return trimmed === "" ? undefined : trimmed;
}, z.email("Enter a valid email address.").optional());

export const shippingCountryCodeSchema = z
	.string()
	.trim()
	.transform((value) => value.toUpperCase())
	.refine((value) => value === "CA", {
		message: "We currently support delivery addresses in Canada only.",
	});

export const shippingProvinceCodeSchema = z
	.string()
	.trim()
	.transform((value) => value.toUpperCase())
	.refine(
		(value) =>
			supportedCanadianProvinceCodes.includes(
				value as (typeof supportedCanadianProvinceCodes)[number]
			),
		{
			message: "Select a Canadian province or territory.",
		}
	);

export const shippingPostalCodeSchema = z
	.string()
	.trim()
	.transform((value) => normalizeCanadianPostalCode(value))
	.refine((value) => canadianPostalCodePattern.test(value), {
		message: "Enter a valid Canadian postal code.",
	});

export const shippingAddressSchema = z.object({
	name: z.string().trim().min(1, "Enter the full name.").max(64, "Name is too long."),
	organization: optionalTrimmedString(100),
	address_line_1: z.string().trim().min(1, "Enter address line 1.").max(100),
	address_line_2: optionalTrimmedString(50),
	city_locality: z.string().trim().min(1, "Enter the city.").max(64),
	state_province: shippingProvinceCodeSchema,
	postal_code: shippingPostalCodeSchema,
	country_code: shippingCountryCodeSchema,
	phone: optionalTrimmedString(32),
	email: optionalEmailString,
});

const parcelSchema = z.object({
	length: z.coerce.number().positive("Length must be greater than 0."),
	width: z.coerce.number().positive("Width must be greater than 0."),
	height: z.coerce.number().positive("Height must be greater than 0."),
	weight: z.coerce.number().positive("Weight must be greater than 0."),
	distance_unit: z.enum(["cm", "in"]),
	mass_unit: z.enum(["kg", "lb"]),
});

export const shippoRatesInputSchema = z.object({
	address_from: shippingAddressSchema,
	address_to: shippingAddressSchema,
	parcel: parcelSchema,
});

const shippoRateSchema = z.object({
	objectId: z.string(),
	provider: z.string(),
	amount: z.string(),
	currency: z.string(),
	amountLocal: z.string(),
	currencyLocal: z.string(),
	servicelevel: z.object({
		name: z.string().optional(),
		token: z.string().optional(),
		terms: z.string().optional(),
		extendedToken: z.string().optional(),
	}),
	estimatedDays: z.number().optional(),
	durationTerms: z.string().optional(),
	arrivesBy: z.string().optional(),
	attributes: z.array(z.string()),
	messages: z
		.array(
			z.object({
				source: z.string().optional(),
				code: z.string().optional(),
				text: z.string().optional(),
			})
		)
		.optional(),
});

export const shippoRatesResponseSchema = z.object({
	carriersRequested: z.array(
		z.object({
			carrier: z.string(),
			accountId: z.string(),
			carrierName: z.string().optional(),
		})
	),
	rates: z.array(shippoRateSchema),
	shipmentMessages: z.array(
		z.object({
			source: z.string().optional(),
			code: z.string().optional(),
			text: z.string().optional(),
		})
	),
});

export type ShippoRatesInput = z.infer<typeof shippoRatesInputSchema>;
export type ShippoRatesResponse = z.infer<typeof shippoRatesResponseSchema>;
export type ShippoRate = z.infer<typeof shippoRateSchema>;

export class ShippoRatesError extends Error {
	status: number;
	details: unknown;

	constructor(message: string, status: number, details?: unknown) {
		super(message);
		this.name = "ShippoRatesError";
		this.status = status;
		this.details = details;
	}
}

function mapAddress(address: z.infer<typeof shippingAddressSchema>) {
	return {
		name: address.name,
		company: address.organization,
		street1: address.address_line_1,
		street2: address.address_line_2 || undefined,
		city: address.city_locality,
		state: address.state_province,
		zip: address.postal_code,
		country: address.country_code,
		phone: address.phone || undefined,
		email: address.email || undefined,
	};
}

function mapParcel(parcel: z.infer<typeof parcelSchema>) {
	return {
		length: String(parcel.length),
		width: String(parcel.width),
		height: String(parcel.height),
		weight: String(parcel.weight),
		distanceUnit: parcel.distance_unit,
		massUnit: parcel.mass_unit,
	};
}

function sortRates(rates: Rate[]) {
	return [...rates].sort((left, right) => Number(left.amount) - Number(right.amount));
}

export async function getSupportedCarrierAccounts() {
	const shippo = getShippoSdkClient();
	const expectTestAccounts = isShippoTestToken();
	const response = await shippo.carrierAccounts.list({
		results: 100,
		page: 1,
	});
	const accounts = response.results ?? [];

	return accounts.filter((account) => {
		const accountMatchesTokenMode = expectTestAccounts
			? account.test === true
			: account.test !== true;

		return (
			Boolean(account.objectId) &&
			Boolean(account.active) &&
			accountMatchesTokenMode &&
			supportedCarrierTokens.includes(account.carrier as (typeof supportedCarrierTokens)[number])
		);
	});
}

export async function quoteRatesWithShippo(input: ShippoRatesInput): Promise<ShippoRatesResponse> {
	const shippo = getShippoSdkClient();
	const carrierAccounts = await getSupportedCarrierAccounts();

	if (carrierAccounts.length === 0) {
		throw new ShippoRatesError(
			isShippoTestToken()
				? "No active test-mode Canada Post, FedEx, or UPS carrier accounts are connected in Shippo."
				: "No active live-mode Canada Post, FedEx, or UPS carrier accounts are connected in Shippo.",
			400
		);
	}

	const shipmentRequest: ShipmentCreateRequest = {
		addressFrom: mapAddress(input.address_from),
		addressTo: mapAddress(input.address_to),
		addressReturn: mapAddress(input.address_from),
		parcels: [mapParcel(input.parcel)],
		async: false,
		carrierAccounts: carrierAccounts.flatMap((account) =>
			account.objectId ? [account.objectId] : []
		),
		metadata: "Protomass shipping demo quote",
	};

	const shipment = await shippo.shipments.create(shipmentRequest);

	return shippoRatesResponseSchema.parse({
		carriersRequested: carrierAccounts.flatMap((account) =>
			account.objectId
				? [
						{
							carrier: account.carrier,
							accountId: account.objectId,
							carrierName:
								typeof account.carrierName === "string" ? account.carrierName : undefined,
						},
					]
				: []
		),
		rates: sortRates(shipment.rates),
		shipmentMessages: shipment.messages,
	});
}

export async function getShippoRate(rateObjectId: string): Promise<ShippoRate> {
	const shippo = getShippoSdkClient();
	const rate = await shippo.rates.get(rateObjectId);

	return shippoRateSchema.parse(rate);
}
