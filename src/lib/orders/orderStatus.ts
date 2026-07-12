export const ORDER_STATUSES = [
	"pending_review",
	"changes_requested",
	"cancelled",
	"pending",
	"printed",
	"pickup",
	"complete",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const ALLOWED_ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
	pending_review: ["changes_requested", "cancelled", "pending"],
	changes_requested: ["cancelled", "pending"],
	cancelled: [],
	pending: ["printed"],
	printed: ["pickup"],
	pickup: ["complete"],
	complete: [],
};

export function isOrderStatus(value: string): value is OrderStatus {
	return ORDER_STATUSES.includes(value as OrderStatus);
}

export function getAllowedOrderStatusTransitions(status?: string | null): readonly OrderStatus[] {
	if (!status || !isOrderStatus(status)) {
		return [];
	}

	return ALLOWED_ORDER_STATUS_TRANSITIONS[status];
}

export function canTransitionOrderStatus(from?: string | null, to?: string | null) {
	if (!from || !to || !isOrderStatus(from) || !isOrderStatus(to)) {
		return false;
	}

	return getAllowedOrderStatusTransitions(from).includes(to);
}
