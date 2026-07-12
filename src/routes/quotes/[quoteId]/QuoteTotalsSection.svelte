<script lang="ts">
	import { formatShippingCurrency, type ShippingRate } from "./page.shared";

	let {
		isManualReview,
		fulfillmentMethod,
		selectedShippingRate,
		quoteTotal,
		taxPreview,
		totalWithShipping,
		toCurrency,
	}: Props = $props();

	type Props = {
		isManualReview: boolean;
		fulfillmentMethod: "pickup" | "delivery";
		selectedShippingRate: ShippingRate | null;
		quoteTotal: number | null;
		taxPreview: { taxAmountDollars: number } | null;
		totalWithShipping: number | null;
		toCurrency: (value: number) => string;
	};
</script>

{#if !isManualReview && (fulfillmentMethod === "pickup" || selectedShippingRate)}
	<div class="review-list final-total-list">
		<div class="review-row final-line-item">
			<span>Print estimate</span>
			<strong>{quoteTotal != null ? toCurrency(quoteTotal) : "TBD"}</strong>
		</div>
		{#if fulfillmentMethod === "delivery" && selectedShippingRate}
			<div class="review-row final-line-item">
				<span>Shipping</span>
				<strong>
					{formatShippingCurrency(selectedShippingRate.amount, selectedShippingRate.currency)}
				</strong>
			</div>
		{/if}
		<div class="review-row final-line-item">
			<span>Tax</span>
			<strong>{taxPreview != null ? toCurrency(taxPreview.taxAmountDollars) : "TBD"}</strong>
		</div>
		<div class="review-row total final-total-row">
			<span>Total</span>
			<strong>{totalWithShipping != null ? toCurrency(totalWithShipping) : "TBD"}</strong>
		</div>
	</div>
{/if}

<style>
	.review-list {
		margin-top: 1rem;
		display: grid;
		gap: 0.5rem;
		padding-top: 1rem;
		border-top: 1px solid #e2e8f0;
	}

	.review-row {
		padding: 0.7rem 0;
		border-bottom: 1px solid #e2e8f0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		column-gap: 1rem;
		align-items: center;
	}

	.review-row.total {
		padding-top: 1rem;
		border-bottom: 0;
	}

	.final-total-list {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid #e2e8f0;
	}

	.final-total-row {
		align-items: end;
	}

	.final-line-item span {
		color: #64748b;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	.final-line-item strong {
		font-size: 1rem;
		font-weight: 600;
		color: #0f172a;
	}

	.final-total-row strong {
		font-size: 1.8rem;
		font-weight: 800;
		color: #2563eb;
	}
</style>
