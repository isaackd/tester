import { z } from "zod";
import { getShippoServerClient } from "./shippo";
import {
	shippingCountryCodeSchema,
	shippingPostalCodeSchema,
	shippingProvinceCodeSchema,
} from "./rates";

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

const shippoValidationReasonSchema = z.object({
	code: z.string().optional(),
	description: z.string().optional(),
});

const shippoRecommendedAddressSchema = z.object({
	address_line_1: z.string().optional(),
	address_line_2: z.string().optional(),
	city_locality: z.string().optional(),
	state_province: z.string().optional(),
	postal_code: z.string().optional(),
	country_code: z.string().optional(),
	name: z.string().optional(),
	organization: z.string().optional(),
	phone: z.string().optional(),
	email: z.string().optional(),
	complete_address: z.string().optional(),
	confidence_result: z
		.object({
			code: z.string().optional(),
			score: z.string().optional(),
			description: z.string().optional(),
		})
		.optional(),
});

export const shippoAddressValidationInputSchema = z.object({
	name: z.string().trim().min(1, "Enter the recipient name.").max(64).optional(),
	organization: optionalTrimmedString(100),
	address_line_1: z
		.string()
		.trim()
		.min(1, "Enter the street address.")
		.max(100, "Street address is too long."),
	address_line_2: optionalTrimmedString(50),
	city_locality: z.string().trim().min(1, "Enter the city.").max(64),
	state_province: shippingProvinceCodeSchema,
	postal_code: shippingPostalCodeSchema,
	country_code: shippingCountryCodeSchema,
	phone: optionalTrimmedString(32),
	email: optionalEmailString,
});

export const shippoAddressValidationResponseSchema = z.object({
	original_address: z.object({
		address_line_1: z.string().optional(),
		address_line_2: z.string().optional(),
		city_locality: z.string().optional(),
		state_province: z.string().optional(),
		postal_code: z.string().optional(),
		country_code: z.string().optional(),
		name: z.string().optional(),
		organization: z.string().optional(),
		phone: z.string().optional(),
		email: z.string().optional(),
	}),
	analysis: z.object({
		validation_result: z.object({
			value: z.string(),
			reasons: z.array(shippoValidationReasonSchema).default([]),
		}),
		address_type: z.string().optional(),
		changed_attributes: z.array(z.string()).default([]),
	}),
	recommended_address: shippoRecommendedAddressSchema.optional(),
	geo: z
		.object({
			latitude: z.number().optional(),
			longitude: z.number().optional(),
		})
		.optional(),
});

export type ShippoAddressValidationInput = z.infer<typeof shippoAddressValidationInputSchema>;
export type ShippoAddressValidationResponse = z.infer<typeof shippoAddressValidationResponseSchema>;

export class ShippoAddressValidationError extends Error {
	status: number;
	details: unknown;

	constructor(message: string, status: number, details: unknown) {
		super(message);
		this.name = "ShippoAddressValidationError";
		this.status = status;
		this.details = details;
	}
}

export function isShippoAddressValid(result: ShippoAddressValidationResponse) {
	return result.analysis.validation_result.value.trim().toLowerCase() === "valid";
}

export function getShippoAddressValidationMessage(result: ShippoAddressValidationResponse) {
	const firstReason = result.analysis.validation_result.reasons.find((reason) =>
		Boolean(reason.description?.trim())
	)?.description;
	const recommendedAddress = result.recommended_address?.complete_address?.trim();

	if (firstReason && recommendedAddress) {
		return `${firstReason} Try: ${recommendedAddress}.`;
	}

	if (firstReason) {
		return firstReason;
	}

	if (recommendedAddress) {
		return `We couldn't validate that Canadian delivery address. Try: ${recommendedAddress}.`;
	}

	return "Enter a valid Canadian delivery address.";
}

export function buildShippoAddressValidationQuery(input: ShippoAddressValidationInput) {
	const query = new URLSearchParams();

	for (const [key, value] of Object.entries(input)) {
		if (!value) {
			continue;
		}

		query.set(key, value);
	}

	return query.toString();
}

export async function validateAddressWithShippo(
	input: ShippoAddressValidationInput
): Promise<ShippoAddressValidationResponse> {
	const shippo = getShippoServerClient();
	const query = buildShippoAddressValidationQuery(input);
	const context = {
		options: shippo._options,
		baseURL: shippo._baseURL ?? "",
		operationID: "ValidateAddressV2",
		oAuth2Scopes: null,
		resolvedSecurity: null,
		securitySource: shippo._options.apiKeyHeader,
		retryConfig: shippo._options.retryConfig ?? { strategy: "none" as const },
		retryCodes: ["429", "500", "502", "503", "504"],
	};

	const requestResult = shippo._createRequest(
		context,
		{
			method: "GET",
			path: "/v2/addresses/validate",
			query,
			headers: new Headers({
				Accept: "application/json",
			}),
			security: {
				basic: {},
				headers: {
					Authorization: String(shippo._options.apiKeyHeader ?? ""),
				},
				queryParams: {},
				cookies: {},
				oauth2: { type: "none" },
			},
			userAgent: shippo._options.userAgent,
			timeoutMs: shippo._options.timeoutMs ?? 10_000,
		},
		undefined
	);

	if (!requestResult.ok) {
		throw requestResult.error;
	}

	const responseResult = await shippo._do(requestResult.value, {
		context,
		errorCodes: ["422", "4XX", "5XX"],
		retryConfig: context.retryConfig,
		retryCodes: context.retryCodes,
	});

	if (!responseResult.ok) {
		throw responseResult.error;
	}

	const response = responseResult.value;
	const payload = await response.json().catch(() => null);

	if (!response.ok) {
		throw new ShippoAddressValidationError(
			"Shippo address validation request failed.",
			response.status,
			payload
		);
	}

	return shippoAddressValidationResponseSchema.parse(payload);
}
