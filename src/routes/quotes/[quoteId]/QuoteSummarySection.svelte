<script lang="ts">
	import type { QuotePageData } from "./page.shared";

	let {
		quote,
		activeMaterialTitle,
		finishLabel,
		isManualReview,
		actionError,
		submitError,
		actionNotice,
		reviewMessage,
		quoteTotal,
		unitTitle,
		modelVolume,
		modelDimensions,
		toCurrency,
		quantity = $bindable(),
		technicianNotes = $bindable(),
	}: Props = $props();

	type Props = {
		quote: QuotePageData["quote"];
		activeMaterialTitle: string;
		finishLabel: string;
		isManualReview: boolean;
		actionError: string;
		submitError: string;
		actionNotice: string;
		reviewMessage: string;
		quoteTotal: number | null;
		unitTitle: string;
		modelVolume: string;
		modelDimensions: string;
		toCurrency: (value: number) => string;
		quantity: number;
		technicianNotes: string;
	};
</script>

<div class="section-head">
	<div>
		<h3>Summary</h3>
	</div>
	<p class="section-copy">
		{isManualReview
			? "Review your configuration and submit it for manual review when you're ready."
			: "Review your quote and continue to checkout when you're ready."}
	</p>
</div>

{#if actionError}
	<div class="alert">{actionError}</div>
{/if}

{#if submitError}
	<div class="alert">{submitError}</div>
{/if}

{#if actionNotice}
	<div class="alert neutral">{actionNotice}</div>
{/if}

<div class="review-hero">
	<div class="review-config">
		<span>Configuration</span>
		<strong>{quote.model.originalFileName}</strong>
		<p>{activeMaterialTitle} · {finishLabel}</p>
		<p>{unitTitle}</p>
		<p>{modelVolume}</p>
		<p>{modelDimensions}</p>
	</div>

	<div class="review-quantity">
		<span>Parts</span>

		<div class="quantity-picker">
			<button type="button" onclick={() => (quantity = Math.max(1, quantity - 1))}>−</button>
			<span>{quantity}</span>
			<button type="button" onclick={() => (quantity += 1)}>+</button>
		</div>
	</div>
</div>

{#if !isManualReview}
	<div class="review-list">
		<div class="review-row total">
			<span>Print Estimate</span>
			<strong>{quoteTotal != null ? toCurrency(quoteTotal) : "TBD"}</strong>
		</div>
	</div>
{/if}

{#if reviewMessage}
	<div class="manual-banner">
		<p>{reviewMessage}</p>
	</div>
{/if}

<div class="notes-block">
	<label class="notes-label" for="quote-notes">Notes</label>
	<textarea
		id="quote-notes"
		bind:value={technicianNotes}
		maxlength="1000"
		rows="3"
		placeholder="Tell us about fit, strength, orientation, surface finish, or anything else we should know."
	></textarea>
	<span>{technicianNotes.length}/1000</span>
</div>

<style>
	.section-head {
		margin-bottom: 1rem;
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: end;
	}

	.section-head h3 {
		margin: 0;
		font-size: 1.4rem;
		line-height: 1.15;
		letter-spacing: -0.04em;
	}

	.section-copy {
		margin: 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.6;
		max-width: 24rem;
	}

	.alert {
		margin-bottom: 1rem;
		padding: 0.9rem 1rem;
		border: 1px solid #fecaca;
		border-radius: 1rem;
		background: #fef2f2;
		color: #991b1b;
		font-size: 0.92rem;
		line-height: 1.55;
		font-weight: 650;
	}

	.alert.neutral {
		border-color: #bfdbfe;
		background: #eff6ff;
		color: #1d4ed8;
	}

	.review-hero {
		display: grid;
		grid-template-columns: minmax(0, 1.3fr) minmax(16rem, 0.7fr);
		gap: 1rem;
		padding: 1.1rem 0 1rem;
		border-top: 1px solid #e2e8f0;
	}

	.review-config {
		display: grid;
		gap: 0.3rem;
		align-content: start;
	}

	.review-config span,
	.review-quantity span,
	.review-row span {
		display: block;
		color: #64748b;
		font-size: 0.76rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.review-config strong {
		font-size: 1.5rem;
		line-height: 1.2;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.review-config p {
		margin: 0.2rem 0 0;
		color: #64748b;
		font-size: 0.95rem;
	}

	.review-quantity {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.85rem;
		flex-wrap: wrap;
	}

	.quantity-picker {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.4rem;
		border: 1px solid #dbeafe;
		border-radius: 999px;
		background: #eff6ff;
	}

	.quantity-picker button {
		width: 2.25rem;
		height: 2.25rem;
		border: 0;
		border-radius: 999px;
		background: #ffffff;
		color: #2563eb;
		font-size: 1.2rem;
		font-weight: 900;
		display: flex;
		align-items: center;
		justify-content: center;
		line-height: 1;
	}

	.quantity-picker span {
		min-width: 2rem;
		text-align: center;
		font-weight: 850;
	}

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

	.review-row strong {
		display: block;
		font-size: 1.8rem;
		color: #2563eb;
	}

	.manual-banner {
		margin-top: 1rem;
		padding: 0.95rem 1rem;
		border: 1px solid #fcd34d;
		border-radius: 1rem;
		background: #fffbeb;
		color: #92400e;
	}

	.manual-banner p {
		margin: 0;
		font-size: 0.92rem;
		line-height: 1.55;
		font-weight: 650;
	}

	.notes-block {
		margin-top: 1rem;
		display: grid;
		gap: 0.45rem;
	}

	.notes-label {
		color: #0f172a;
		font-size: 0.85rem;
		font-weight: 850;
	}

	.notes-block textarea {
		width: 100%;
		resize: vertical;
		border: 1px solid #cbd5e1;
		border-radius: 1rem;
		background: #ffffff;
		color: #0f172a;
		font: inherit;
		line-height: 1.45;
		font-size: 1rem;
	}

	.notes-block textarea:focus {
		outline: none;
		border-color: #2563eb;
		box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
	}

	.notes-block span {
		color: #64748b;
		font-size: 0.75rem;
		font-weight: 700;
		text-align: right;
	}

	@media (max-width: 720px) {
		.review-hero {
			grid-template-columns: 1fr;
		}

		.section-head {
			flex-direction: column;
			align-items: start;
		}

		.review-quantity {
			flex-direction: column;
			align-items: start;
		}
	}
</style>
