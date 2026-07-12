import { shippingAddressSchema } from "$lib/server/shipping/rates";
import type { OrderFulfillmentInput } from "$lib/server/quote/checkout";
import { z } from "zod";

type FieldSource = FormData | URLSearchParams;

function getTrimmedValue(source: FieldSource, key: string) {
	const value = source.get(key);
	return typeof value === "string" ? value.trim() : "";
}

export function parseOrderFulfillmentFields(
	source: FieldSource,
	options: {
		requireDeliveryAddress: boolean;
		requireSelectedRate: boolean;
		forceDelivery?: boolean;
	}
): { success: true; data: OrderFulfillmentInput } | { success: false; error: string } {
	const fulfillmentMethod = options.forceDelivery
		? "delivery"
		: getTrimmedValue(source, "fulfillment_method") === "pickup"
			? "pickup"
			: "delivery";

	if (fulfillmentMethod === "pickup") {
		return {
			success: true,
			data: {
				fulfillmentMethod,
			},
		};
	}

	const parsedAddress = shippingAddressSchema.safeParse({
		name: getTrimmedValue(source, "delivery_name"),
		address_line_1: getTrimmedValue(source, "delivery_address_line_1"),
		address_line_2: getTrimmedValue(source, "delivery_address_line_2"),
		city_locality: getTrimmedValue(source, "delivery_city_locality"),
		state_province: getTrimmedValue(source, "delivery_state_province"),
		postal_code: getTrimmedValue(source, "delivery_postal_code"),
		country_code: getTrimmedValue(source, "delivery_country_code"),
		phone: getTrimmedValue(source, "delivery_phone"),
		email: getTrimmedValue(source, "delivery_email"),
	});

	if (!parsedAddress.success) {
		if (!options.requireDeliveryAddress) {
			return {
				success: true,
				data: {
					fulfillmentMethod,
				},
			};
		}

		return {
			success: false,
			error: parsedAddress.error.issues[0]?.message ?? "Enter a valid delivery address.",
		};
	}

	const selectedRateObjectId = getTrimmedValue(source, "selected_rate_object_id");

	if (options.requireSelectedRate && !selectedRateObjectId) {
		return {
			success: false,
			error: "Select a delivery rate before submitting the order.",
		};
	}

	return {
		success: true,
		data: {
			fulfillmentMethod,
			address: parsedAddress.data,
			selectedRateObjectId: selectedRateObjectId || undefined,
		},
	};
}

const storedOrderFulfillmentSchema = z
	.object({
		fulfillmentMethod: z.enum(["delivery", "pickup"]),
		address: shippingAddressSchema.optional(),
		selectedRateObjectId: z.string().trim().min(1).optional(),
	})
	.superRefine((value, ctx) => {
		if (value.fulfillmentMethod === "delivery" && !value.address) {
			ctx.addIssue({
				code: "custom",
				message: "Delivery fulfillment requires an address.",
				path: ["address"],
			});
		}
	});

export function serializeOrderFulfillment(fulfillment: OrderFulfillmentInput | null | undefined) {
	if (!fulfillment) {
		return null;
	}

	return JSON.stringify({
		fulfillmentMethod: fulfillment.fulfillmentMethod,
		address: fulfillment.address,
		selectedRateObjectId: fulfillment.selectedRateObjectId,
	} satisfies OrderFulfillmentInput);
}

export function parseStoredOrderFulfillment(
	value: string | null | undefined
): OrderFulfillmentInput | null {
	if (!value) {
		return null;
	}

	try {
		const parsed = storedOrderFulfillmentSchema.safeParse(JSON.parse(value));
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}
