import { describe, expect, it } from "vitest";
import {
	calculateTaxAmounts,
	getTaxLocationForFulfillment,
	getTaxRate,
	normalizeTaxProvince,
	PICKUP_TAX_LOCATION,
} from "../../src/lib/tax";

describe("tax helpers", () => {
	it("normalizes province codes", () => {
		expect(normalizeTaxProvince(" on ")).toBe("ON");
		expect(normalizeTaxProvince("")).toBeNull();
	});

	it("returns ontario hst for canadian orders", () => {
		expect(getTaxRate({ countryCode: "CA", provinceCode: "ON" })).toBe(0.13);
	});

	it("returns nova scotia hst at 14 percent", () => {
		expect(getTaxRate({ countryCode: "CA", provinceCode: "NS" })).toBe(0.14);
	});

	it("returns gst only for british columbia", () => {
		expect(getTaxRate({ countryCode: "CA", provinceCode: "BC" })).toBe(0.05);
	});

	it("returns gst only for quebec", () => {
		expect(getTaxRate({ countryCode: "CA", provinceCode: "QC" })).toBe(0.05);
	});

	it("returns gst only for saskatchewan", () => {
		expect(getTaxRate({ countryCode: "CA", provinceCode: "SK" })).toBe(0.05);
	});

	it("returns zero tax for non-canadian orders", () => {
		expect(getTaxRate({ countryCode: "US", provinceCode: "NY" })).toBe(0);
	});

	it("calculates tax on subtotal plus shipping", () => {
		expect(
			calculateTaxAmounts({
				subtotalAmount: 10_000,
				shippingAmount: 2_000,
				countryCode: "CA",
				provinceCode: "ON",
			})
		).toEqual({
			subtotalAmount: 10_000,
			shippingAmount: 2_000,
			taxRate: 0.13,
			taxAmount: 1_560,
			totalAmount: 13_560,
			taxProvince: "ON",
		});
	});

	it("uses the pickup tax location for pickup orders", () => {
		expect(getTaxLocationForFulfillment({ fulfillmentMethod: "pickup" })).toEqual(
			PICKUP_TAX_LOCATION
		);
	});

	it("preserves delivery tax location fields", () => {
		expect(
			getTaxLocationForFulfillment({
				fulfillmentMethod: "delivery",
				countryCode: "ca",
				provinceCode: " qc ",
			})
		).toEqual({
			countryCode: "CA",
			provinceCode: "QC",
		});
	});
});
