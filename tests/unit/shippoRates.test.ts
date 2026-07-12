import { describe, expect, it } from "vitest";
import { shippoRatesInputSchema } from "../../src/lib/server/shipping/rates";

describe("shippoRatesInputSchema", () => {
	it("accepts a CA to CA shipment", () => {
		const parsed = shippoRatesInputSchema.safeParse({
			address_from: {
				name: "Protomass 3D",
				address_line_1: "1117 Hearst Circle",
				city_locality: "Ottawa",
				state_province: "ON",
				postal_code: "K2C 3P6",
				country_code: "CA",
			},
			address_to: {
				name: "Taylor Doe",
				address_line_1: "500 King St W",
				city_locality: "Toronto",
				state_province: "ON",
				postal_code: "M5V 1L9",
				country_code: "CA",
			},
			parcel: {
				length: 20,
				width: 15,
				height: 10,
				weight: 1,
				distance_unit: "cm",
				mass_unit: "kg",
			},
		});

		expect(parsed.success).toBe(true);
	});

	it("normalizes Canadian postal codes before validating them", () => {
		const parsed = shippoRatesInputSchema.safeParse({
			address_from: {
				name: "Protomass 3D",
				address_line_1: "1117 Hearst Circle",
				city_locality: "Ottawa",
				state_province: "ON",
				postal_code: "K2C  3P6",
				country_code: "CA",
			},
			address_to: {
				name: "Taylor Doe",
				address_line_1: "500 King St W",
				city_locality: "Toronto",
				state_province: "ON",
				postal_code: "M5V1L9",
				country_code: "CA",
			},
			parcel: {
				length: 20,
				width: 15,
				height: 10,
				weight: 1,
				distance_unit: "cm",
				mass_unit: "kg",
			},
		});

		expect(parsed.success).toBe(true);
		if (parsed.success) {
			expect(parsed.data.address_from.postal_code).toBe("K2C3P6");
			expect(parsed.data.address_to.postal_code).toBe("M5V1L9");
		}
	});

	it("rejects non-Canadian shipment addresses", () => {
		const parsed = shippoRatesInputSchema.safeParse({
			address_from: {
				name: "Protomass 3D",
				address_line_1: "1117 Hearst Circle",
				city_locality: "Ottawa",
				state_province: "ON",
				postal_code: "K2C 3P6",
				country_code: "GB",
			},
			address_to: {
				name: "Taylor Doe",
				address_line_1: "500 King St W",
				city_locality: "Toronto",
				state_province: "ON",
				postal_code: "M5V 1L9",
				country_code: "US",
			},
			parcel: {
				length: 20,
				width: 15,
				height: 10,
				weight: 1,
				distance_unit: "cm",
				mass_unit: "kg",
			},
		});

		expect(parsed.success).toBe(false);
	});

	it("rejects non-positive parcel values", () => {
		const parsed = shippoRatesInputSchema.safeParse({
			address_from: {
				name: "Protomass 3D",
				address_line_1: "1117 Hearst Circle",
				city_locality: "Ottawa",
				state_province: "ON",
				postal_code: "K2C 3P6",
				country_code: "CA",
			},
			address_to: {
				name: "Taylor Doe",
				address_line_1: "500 King St W",
				city_locality: "Toronto",
				state_province: "ON",
				postal_code: "M5V 1L9",
				country_code: "CA",
			},
			parcel: {
				length: 0,
				width: 15,
				height: 10,
				weight: 1,
				distance_unit: "cm",
				mass_unit: "kg",
			},
		});

		expect(parsed.success).toBe(false);
	});
});
