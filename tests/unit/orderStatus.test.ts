import { describe, expect, it } from "vitest";

import {
	canTransitionOrderStatus,
	getAllowedOrderStatusTransitions,
	isOrderStatus,
} from "../../src/lib/orders/orderStatus";

describe("isOrderStatus", () => {
	it("accepts known order statuses", () => {
		expect(isOrderStatus("pending_review")).toBe(true);
		expect(isOrderStatus("printed")).toBe(true);
		expect(isOrderStatus("complete")).toBe(true);
	});

	it("rejects derived or unknown statuses", () => {
		expect(isOrderStatus("waiting_payment")).toBe(false);
		expect(isOrderStatus("archived")).toBe(false);
	});
});

describe("getAllowedOrderStatusTransitions", () => {
	it("returns adjacent transitions for the review workflow", () => {
		expect(getAllowedOrderStatusTransitions("pending_review")).toEqual([
			"changes_requested",
			"cancelled",
			"pending",
		]);
		expect(getAllowedOrderStatusTransitions("changes_requested")).toEqual(["cancelled", "pending"]);
	});

	it("returns adjacent forward-only production transitions", () => {
		expect(getAllowedOrderStatusTransitions("pending")).toEqual(["printed"]);
		expect(getAllowedOrderStatusTransitions("printed")).toEqual(["pickup"]);
		expect(getAllowedOrderStatusTransitions("pickup")).toEqual(["complete"]);
	});

	it("treats terminal states as terminal", () => {
		expect(getAllowedOrderStatusTransitions("cancelled")).toEqual([]);
		expect(getAllowedOrderStatusTransitions("complete")).toEqual([]);
	});
});

describe("canTransitionOrderStatus", () => {
	it("allows intended workflow steps", () => {
		expect(canTransitionOrderStatus("pending_review", "changes_requested")).toBe(true);
		expect(canTransitionOrderStatus("changes_requested", "pending")).toBe(true);
		expect(canTransitionOrderStatus("pending", "printed")).toBe(true);
		expect(canTransitionOrderStatus("printed", "pickup")).toBe(true);
		expect(canTransitionOrderStatus("pickup", "complete")).toBe(true);
	});

	it("blocks skipped steps and backwards transitions", () => {
		expect(canTransitionOrderStatus("pending", "complete")).toBe(false);
		expect(canTransitionOrderStatus("pending", "pickup")).toBe(false);
		expect(canTransitionOrderStatus("printed", "pending")).toBe(false);
		expect(canTransitionOrderStatus("complete", "printed")).toBe(false);
		expect(canTransitionOrderStatus("cancelled", "pending")).toBe(false);
	});

	it("blocks invalid and same-state transitions", () => {
		expect(canTransitionOrderStatus("changes_requested", "changes_requested")).toBe(false);
		expect(canTransitionOrderStatus("waiting_payment", "pending")).toBe(false);
		expect(canTransitionOrderStatus("pending", "waiting_payment")).toBe(false);
	});
});
