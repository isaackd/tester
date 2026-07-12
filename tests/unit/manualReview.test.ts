import { describe, expect, it } from "vitest";

import {
	getQuoteManualReviewReason,
	getQuoteManualReviewReasonCode,
	getQuoteManualReviewStatusMessage,
	normalizeCustomerNotes,
} from "../../src/lib/quote/manualReview";

describe("normalizeCustomerNotes", () => {
	it("returns null for undefined, empty, and whitespace-only notes", () => {
		expect(normalizeCustomerNotes()).toBeNull();
		expect(normalizeCustomerNotes("")).toBeNull();
		expect(normalizeCustomerNotes("   \n\t  ")).toBeNull();
	});

	it("trims non-empty notes", () => {
		expect(normalizeCustomerNotes("  check surface finish  ")).toBe("check surface finish");
	});
});

describe("getQuoteManualReviewReason", () => {
	it("keeps an instant quote instant when there are no manual-review triggers", () => {
		expect(
			getQuoteManualReviewReason({
				notes: null,
				quantity: 1,
				total: 42,
				isManual: false,
			})
		).toBeNull();
	});

	it("does not treat whitespace-only notes as a manual-review trigger", () => {
		expect(
			getQuoteManualReviewReason({
				notes: "   ",
				quantity: 1,
				total: 42,
				isManual: false,
			})
		).toBeNull();
	});

	it("routes non-empty notes to manual review", () => {
		expect(
			getQuoteManualReviewReason({
				notes: "Need exact fit on this bracket",
				quantity: 1,
				total: 42,
				isManual: false,
			})
		).toBe("customer_notes");
	});

	it("keeps customer notes as the primary reason when other triggers also apply", () => {
		expect(
			getQuoteManualReviewReason({
				notes: "Please orient for strength",
				quantity: 10,
				total: 250,
				isManual: true,
			})
		).toBe("customer_notes");
	});

	it("routes quantity and price thresholds when notes are absent", () => {
		expect(
			getQuoteManualReviewReason({
				notes: null,
				quantity: 6,
				total: 42,
				isManual: false,
			})
		).toBe("quantity_limit");

		expect(
			getQuoteManualReviewReason({
				notes: null,
				quantity: 1,
				total: 201,
				isManual: false,
			})
		).toBe("price_limit");
	});
});

describe("manual review metadata", () => {
	it("returns the customer-notes status message and reason code", () => {
		expect(getQuoteManualReviewStatusMessage("customer_notes")).toBe(
			"Quotes with customer notes are reviewed manually by our team before pricing is finalized."
		);
		expect(getQuoteManualReviewReasonCode("customer_notes")).toBe("manual_review_customer_notes");
	});
});
