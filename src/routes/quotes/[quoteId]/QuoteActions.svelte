<script lang="ts">
	import QuoteFulfillmentFields from "./QuoteFulfillmentFields.svelte";
	import type { DeliveryAddressState } from "./page.shared";

	let {
		isDirty,
		isUpdatingQuote,
		primaryActionLabel,
		updateQuote,
		isManualReview,
		canSubmitOrder,
		fulfillmentMethod,
		deliveryAddress,
		selectedShippingRateObjectId,
	}: Props = $props();

	type Props = {
		isDirty: boolean;
		isUpdatingQuote: boolean;
		primaryActionLabel: string;
		updateQuote: () => Promise<void>;
		isManualReview: boolean;
		canSubmitOrder: boolean;
		fulfillmentMethod: "pickup" | "delivery";
		deliveryAddress: DeliveryAddressState;
		selectedShippingRateObjectId: string;
	};
</script>

<div class="actions">
	{#if isDirty}
		<button class="primary" type="button" onclick={updateQuote} disabled={isUpdatingQuote}>
			{primaryActionLabel}
		</button>
	{:else if canSubmitOrder}
		<form method="POST" action={isManualReview ? "?/submitReview" : "?/submitOrder"}>
			<QuoteFulfillmentFields {fulfillmentMethod} {deliveryAddress} />
			{#if !isManualReview}
				<input type="hidden" name="selected_rate_object_id" value={selectedShippingRateObjectId} />
			{/if}
			<button class="primary" type="submit" disabled={!canSubmitOrder}>
				{primaryActionLabel}
			</button>
		</form>
	{:else}
		<span class="primary disabled-link">{primaryActionLabel}</span>
	{/if}
</div>

<style>
	.actions {
		margin-top: 1rem;
		display: flex;
		justify-content: flex-end;
	}

	.primary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: 3.1rem;
		padding: 0 1.2rem;
		border-radius: 0.85rem;
		border: 0;
		background: #2563eb;
		color: #ffffff;
		font: inherit;
		font-size: 0.95rem;
		font-weight: 850;
		text-decoration: none;
		box-shadow: 0 14px 28px rgba(37, 99, 235, 0.24);
	}

	.primary:disabled,
	.disabled-link {
		cursor: not-allowed;
		background: #94a3b8;
		box-shadow: none;
		pointer-events: none;
	}

	@media (max-width: 720px) {
		.actions {
			flex-direction: column;
		}

		.primary {
			width: 100%;
		}
	}
</style>
