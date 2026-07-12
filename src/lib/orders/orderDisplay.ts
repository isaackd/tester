export function formatCurrency(value: number) {
	return new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: "USD",
	}).format(value);
}

export function formatOrderDate(date: Date) {
	return date.toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
	});
}

export function formatUnitLabel(unit?: string | null) {
	switch (unit) {
		case "mm":
			return "Millimeters";
		case "cm":
			return "Centimeters";
		case "in":
			return "Inches";
		default:
			return unit ?? "Unknown";
	}
}

export function isInvoicePaid(status?: string | null) {
	return status?.trim().toLowerCase() === "paid";
}

export function getInvoiceStatusLabel(status?: string | null) {
	if (!status?.trim()) {
		return "Awaiting payment";
	}

	return status.replace(/_/g, " ");
}

export function getInvoiceTotalLabel(status?: string | null) {
	return isInvoicePaid(status) ? "Total Paid" : "Total Due";
}

export type DisplayOrderStatus =
	| "waiting_payment"
	| "pending_review"
	| "changes_requested"
	| "cancelled"
	| "pending"
	| "printed"
	| "pickup"
	| "complete";

export function getDisplayOrderStatus(
	orderStatus?: string | null,
	invoiceStatus?: string | null,
	hasInvoiceLink = false,
	requiresPayment = false
): DisplayOrderStatus {
	if (requiresPayment || (hasInvoiceLink && !isInvoicePaid(invoiceStatus))) {
		return "waiting_payment";
	}

	switch (orderStatus) {
		case "pending_review":
		case "changes_requested":
		case "cancelled":
		case "printed":
		case "pickup":
		case "complete":
			return orderStatus;
		case "pending":
		default:
			return "pending";
	}
}

export function getDisplayOrderStatusLabel(status: DisplayOrderStatus) {
	return getDisplayOrderStatusLabelForFulfillment(status, "pickup");
}

export function getDisplayOrderStatusLabelForFulfillment(
	status: DisplayOrderStatus,
	fulfillmentMethod?: "delivery" | "pickup" | null
) {
	const isDeliveryOrder = fulfillmentMethod === "delivery";

	switch (status) {
		case "waiting_payment":
			return "Payment Required";
		case "pending_review":
			return "Pending Review";
		case "changes_requested":
			return "Changes Requested";
		case "cancelled":
			return "Cancelled";
		case "pending":
			return "Queued";
		case "printed":
			return "Printed";
		case "pickup":
			return isDeliveryOrder ? "Shipped" : "Ready for Pickup";
		case "complete":
			return "Complete";
	}
}
