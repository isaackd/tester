import { describe, expect, it } from "vitest";
import {
	buildShippoAddressValidationQuery,
	shippoAddressValidationInputSchema,
} from "../../src/lib/server/shipping/addressValidation";
import { normalizeShippoAuthToken } from "../../src/lib/server/shipping/shippo";

describe("normalizeShippoAuthToken", () => {
	it("adds the ShippoToken prefix when missing", () => {
		expect(normalizeShippoAuthToken("shippo_test_123")).toBe("ShippoToken shippo_test_123");
	});

	it("keeps an existing ShippoToken prefix", () => {
		expect(normalizeShippoAuthToken("ShippoToken shippo_test_123")).toBe(
			"ShippoToken shippo_test_123"
		);
	});
});

describe("shippoAddressValidationInputSchema", () => {
	it("accepts a Canadian address and normalizes country code", () => {
		const parsed = shippoAddressValidationInputSchema.safeParse({
			name: "Taylor Doe",
			address_line_1: "111 Wellington St",
			city_locality: "Ottawa",
			state_province: "on",
			postal_code: "k1a 0a9",
			country_code: "ca",
		});

		expect(parsed.success).toBe(true);
		if (parsed.success) {
			expect(parsed.data.country_code).toBe("CA");
			expect(parsed.data.state_province).toBe("ON");
			expect(parsed.data.postal_code).toBe("K1A0A9");
		}
	});

	it("accepts postal codes with or without spaces by normalizing them", () => {
		const withSpaces = shippoAddressValidationInputSchema.safeParse({
			name: "Taylor Doe",
			address_line_1: "111 Wellington St",
			city_locality: "Ottawa",
			state_province: "ON",
			postal_code: "K1A  0A9",
			country_code: "CA",
		});
		const withoutSpaces = shippoAddressValidationInputSchema.safeParse({
			name: "Taylor Doe",
			address_line_1: "111 Wellington St",
			city_locality: "Ottawa",
			state_province: "ON",
			postal_code: "K1A0A9",
			country_code: "CA",
		});

		expect(withSpaces.success).toBe(true);
		expect(withoutSpaces.success).toBe(true);
		if (withSpaces.success && withoutSpaces.success) {
			expect(withSpaces.data.postal_code).toBe("K1A0A9");
			expect(withoutSpaces.data.postal_code).toBe("K1A0A9");
		}
	});

	it("rejects non-Canadian addresses", () => {
		const parsed = shippoAddressValidationInputSchema.safeParse({
			name: "Taylor Doe",
			address_line_1: "731 Market Street",
			city_locality: "San Francisco",
			state_province: "CA",
			postal_code: "94103",
			country_code: "US",
		});

		expect(parsed.success).toBe(false);
	});

	it("requires a valid Canadian postal code", () => {
		const parsed = shippoAddressValidationInputSchema.safeParse({
			name: "Taylor Doe",
			address_line_1: "111 Wellington St",
			city_locality: "Ottawa",
			state_province: "ON",
			postal_code: "12345",
			country_code: "CA",
		});

		expect(parsed.success).toBe(false);
	});
});

describe("buildShippoAddressValidationQuery", () => {
	it("includes only populated fields", () => {
		const query = buildShippoAddressValidationQuery({
			name: "Taylor Doe",
			address_line_1: "111 Wellington St",
			city_locality: "Ottawa",
			state_province: "ON",
			postal_code: "",
			country_code: "CA",
		});

		expect(query).toContain("name=Taylor+Doe");
		expect(query).toContain("address_line_1=111+Wellington+St");
		expect(query).toContain("city_locality=Ottawa");
		expect(query).not.toContain("postal_code=");
	});
});
