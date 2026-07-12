<script lang="ts">
	import { enhance } from "$app/forms";
	import {
		formatCurrency,
		getInvoiceStatusLabel,
		getInvoiceTotalLabel,
		isInvoicePaid,
	} from "./orderDisplay";

	interface Props {
		total: number;
		printAmount?: number | null;
		shippingAmount?: number | null;
		showShippingAmount?: boolean;
		taxAmount?: number | null;
		taxLabel?: string | null;
		invoiceStatus?: string | null;
		showInvoiceStatus?: boolean;
		invoiceLink?: string | null;
		emphasizePaymentAction?: boolean;
		invoiceActionLabelOverride?: string | null;
		paymentAction?: string | null;
	}

	let {
		total,
		printAmount = null,
		shippingAmount = null,
		showShippingAmount = true,
		taxAmount = null,
		taxLabel = null,
		invoiceStatus,
		showInvoiceStatus = false,
		invoiceLink = null,
		emphasizePaymentAction = false,
		invoiceActionLabelOverride = null,
		paymentAction = null,
	}: Props = $props();

	const invoicePaid = $derived(isInvoicePaid(invoiceStatus));
	const totalLabel = $derived(getInvoiceTotalLabel(invoiceStatus));
	const invoiceStatusLabel = $derived(getInvoiceStatusLabel(invoiceStatus));
	const invoiceActionLabel = $derived(
		invoiceActionLabelOverride ?? (invoicePaid ? "View Invoice" : "Complete Payment")
	);
	let isSubmittingPayment = $state(false);
</script>

<div class="payment-summary" class:paid={invoicePaid} class:due={!invoicePaid}>
	<div class="summary-list">
		{#if showInvoiceStatus}
			<div class="summary-row">
				<span>Invoice Status</span>
				<strong class:paid={invoicePaid} class="invoice-status">{invoiceStatusLabel}</strong>
			</div>
		{/if}

		{#if printAmount != null}
			<div class="summary-row">
				<span>Print Cost</span>
				<strong>{formatCurrency(printAmount)}</strong>
			</div>
		{/if}

		{#if showShippingAmount && shippingAmount != null}
			<div class="summary-row">
				<span>Shipping</span>
				<strong>{formatCurrency(shippingAmount)}</strong>
			</div>
		{/if}

		{#if taxAmount != null}
			<div class="summary-row">
				<span>{taxLabel ?? "Tax"}</span>
				<strong>{formatCurrency(taxAmount)}</strong>
			</div>
		{/if}

		<div class="summary-row total">
			<span>{totalLabel}</span>
			<strong>{formatCurrency(total)}</strong>
		</div>

		<!-- <p class="line-item-note">Includes material, machine time, and processing.</p> -->
	</div>

	{#if invoiceLink}
		<div class="payment-cta" class:paid={invoicePaid} class:due={!invoicePaid}>
			<a
				href={invoiceLink}
				target="_blank"
				rel="noopener"
				class="cta-button"
				class:primary-btn={emphasizePaymentAction && !invoicePaid}
			>
				{invoiceActionLabel}
			</a>
		</div>
	{:else if paymentAction}
		<div class="payment-cta" class:paid={invoicePaid} class:due={!invoicePaid}>
			<form
				method="POST"
				action={paymentAction}
				use:enhance={() => {
					isSubmittingPayment = true;

					return async ({ update }) => {
						await update();
						isSubmittingPayment = false;
						history.replaceState(history.state, "", `${location.pathname}${location.hash}`);
					};
				}}
			>
				<button
					type="submit"
					class="cta-button"
					class:primary-btn={emphasizePaymentAction}
					disabled={isSubmittingPayment}
					aria-disabled={isSubmittingPayment}
				>
					{isSubmittingPayment ? "Preparing Invoice..." : invoiceActionLabel}
				</button>
			</form>
		</div>
	{/if}
</div>

<style>
	.payment-summary {
		display: grid;
		gap: 0.9rem;
	}

	.cta-button {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 3.1rem;
		padding: 0 1rem;
		border-radius: 0.9rem;
		background: #ffffff;
		border: 1px solid #e2e8f0;
		color: #475569;
		text-decoration: none;
		font-size: 0.8rem;
		font-weight: 900;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		white-space: nowrap;
		cursor: pointer;
	}

	.cta-button:disabled {
		cursor: wait;
		opacity: 0.7;
	}

	form {
		margin: 0;
		width: 100%;
	}

	.primary-btn {
		background: #2563eb;
		border-color: #2563eb;
		color: #ffffff;
		box-shadow: 0 12px 24px rgba(37, 99, 235, 0.2);
	}

	.summary-list {
		display: grid;
		gap: 0.75rem;
	}

	.summary-row {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		font-size: 0.9rem;
		color: #64748b;
		font-weight: 600;
	}

	.summary-row.total {
		padding-top: 0.75rem;
		border-top: 1px solid #f1f5f9;
		color: #0f172a;
		font-weight: 850;
		font-size: 1.05rem;
	}

	.summary-row.total strong {
		color: #2563eb;
	}

	.payment-summary.due .summary-row.total {
		font-size: 1.2rem;
	}

	.payment-summary.due .summary-row.total strong {
		font-size: 1.7rem;
		color: black;
		line-height: 1;
	}

	.invoice-status {
		text-transform: capitalize;
	}

	.invoice-status.paid {
		color: #166534;
		font-weight: 750;
	}

	.payment-cta {
		display: grid;
		gap: 0.75rem;
		padding-top: 0.5rem;
	}
</style>
