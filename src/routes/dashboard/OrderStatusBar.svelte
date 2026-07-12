<script lang="ts">
	import { getDisplayOrderStatus } from "$lib/orders/orderDisplay";

	interface Props {
		status: string | null;
		invoiceStatus?: string | null;
		hasInvoiceLink?: boolean;
		requiresPayment?: boolean;
		error?: boolean;
		orderDate: Date;
		fulfillmentMethod?: "delivery" | "pickup" | null;
	}
	let {
		status,
		invoiceStatus = null,
		hasInvoiceLink = false,
		requiresPayment = false,
		error = false,
		orderDate,
		fulfillmentMethod = "pickup",
	}: Props = $props();

	const isDeliveryOrder = $derived(fulfillmentMethod === "delivery");

	const statusMap = {
		waiting_payment: 0,
		pending_review: 0,
		changes_requested: 0,
		cancelled: 0,
		pending: 0,
		printed: 1,
		pickup: 2,
		complete: 2,
	} as const;

	const normalizedStatus = $derived(
		getDisplayOrderStatus(status, invoiceStatus, hasInvoiceLink, requiresPayment)
	);
	const paymentPending = $derived(normalizedStatus === "waiting_payment");
	const reviewStepConfirmed = $derived(
		["pending", "printed", "pickup", "complete"].includes(normalizedStatus)
	);
	const step = $derived(statusMap[normalizedStatus]);
	const statusText = $derived.by(() => {
		switch (normalizedStatus) {
			case "waiting_payment":
				return "Complete payment to move this order into production.";
			case "pending_review":
				return "We're reviewing your order before printing. Check back here for updates.";
			case "changes_requested":
				return "We've requested changes before production can begin. Please check your email for next steps.";
			case "cancelled":
				return "This order has been cancelled.";
			case "pending":
				return "We're getting ready to print your order. Check back here for updates.";
			case "printed":
				return isDeliveryOrder
					? "Your order has been printed and is being packed for shipment."
					: "Your order has been printed and is being prepared for pickup.";
			case "pickup":
				return isDeliveryOrder
					? "Your order has shipped. Please check your email for shipping details."
					: "Your order is ready for pickup! Please check your email for more details.";
			case "complete":
				return isDeliveryOrder ? "Your order has been delivered." : "Your order is complete!";
		}
	});
	const finalStepLabel = $derived(isDeliveryOrder ? "Shipped" : "Pickup");
	const firstStepLabel = $derived(
		normalizedStatus === "waiting_payment"
			? "Payment"
			: normalizedStatus === "pending_review"
				? "Review"
				: normalizedStatus === "changes_requested"
					? "Changes"
					: normalizedStatus === "cancelled"
						? "Cancelled"
						: "Ordered"
	);
</script>

<div class="status-container">
	<div class="progress">
		<div class="entry" class:active={step >= 0 && !paymentPending && reviewStepConfirmed}>
			<div class="bar" class:error></div>
			<p class="label">{firstStepLabel}</p>
			<p class="date">
				{orderDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
			</p>
		</div>
		<div class="entry" class:active={step >= 1}>
			<div class="bar" class:error></div>
			<p class="label">Printed</p>
			<!-- <p class="secondary">{entrySecondaryTexts[1] || "—"}</p> -->
		</div>
		<div class="entry" class:active={step >= 2}>
			<div class="bar" class:error></div>
			<p class="label">{finalStepLabel}</p>
			<!-- <p class="secondary">{entrySecondaryTexts[2] || "—"}</p> -->
		</div>
	</div>
	{#if error}
		<p class="status-msg error">
			We may need additional information to continue your order. Please check your email.
		</p>
	{:else}
		<p class="status-msg">{statusText}</p>
	{/if}
</div>

<style>
	.status-container {
		display: grid;
		gap: 1rem;
	}

	.progress {
		display: flex;
		gap: 0.5rem;
	}
	.entry {
		width: 100%;
		display: flex;
		flex-flow: column nowrap;
		align-items: center;

		&.active .bar {
			background-color: #2563eb;
		}

		&.active .bar.error {
			background-color: red;
		}
	}

	.label {
		margin: 0.4rem 0 0;
		font-size: 0.75rem;
		font-weight: 750;
		color: #94a3b8;
	}

	.entry.active .label {
		color: #0f172a;
	}

	.bar {
		width: 100%;
		height: 0.4rem;
		border-radius: 999px;
		background-color: #e2e8f0;
	}

	.date {
		margin: 0.15rem 0 0;
		font-size: 0.7rem;
		color: #64748b;
		font-weight: 600;
	}

	.status-msg {
		margin: 0;
		font-size: 0.82rem;
		color: #475569;
		line-height: 1.5;
		font-weight: 600;
	}

	.status-msg.error {
		color: #dc2626;
	}
</style>
