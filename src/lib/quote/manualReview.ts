export const MAX_INSTANT_QUOTE_QUANTITY = 5;
export const MAX_INSTANT_QUOTE_TOTAL = 200;

export type QuoteManualReviewReason =
	| "customer_notes"
	| "quantity_limit"
	| "price_limit"
	| "manual_requested";

export function normalizeCustomerNotes(value?: string | null) {
	const trimmed = value?.trim();
	return trimmed ? trimmed : null;
}

export function getQuoteManualReviewReason(args: {
	notes?: string | null;
	quantity: number;
	total?: number | null;
	isManual?: boolean;
}) {
	if (normalizeCustomerNotes(args.notes)) {
		return "customer_notes" satisfies QuoteManualReviewReason;
	}

	if (args.quantity > MAX_INSTANT_QUOTE_QUANTITY) {
		return "quantity_limit" satisfies QuoteManualReviewReason;
	}

	if ((args.total ?? 0) > MAX_INSTANT_QUOTE_TOTAL) {
		return "price_limit" satisfies QuoteManualReviewReason;
	}

	if (args.isManual) {
		return "manual_requested" satisfies QuoteManualReviewReason;
	}

	return null;
}

export function getQuoteManualReviewStatusMessage(reason: QuoteManualReviewReason) {
	switch (reason) {
		case "customer_notes":
			return "Quotes with customer notes are reviewed manually by our team before pricing is finalized.";
		case "quantity_limit":
			return `Orders over ${MAX_INSTANT_QUOTE_QUANTITY} parts require manual review by our team.`;
		case "price_limit":
			return `Quotes over $${MAX_INSTANT_QUOTE_TOTAL} require manual review by our team.`;
		case "manual_requested":
			return "This quote has been routed to manual review.";
	}
}

export function getQuoteManualReviewReasonCode(reason: QuoteManualReviewReason) {
	switch (reason) {
		case "customer_notes":
			return "manual_review_customer_notes";
		case "quantity_limit":
			return "manual_review_quantity_limit";
		case "price_limit":
			return "manual_review_price_limit";
		case "manual_requested":
			return "manual_review_requested";
	}
}
