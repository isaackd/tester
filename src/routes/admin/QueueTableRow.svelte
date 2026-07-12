<script lang="ts">
	import { resolve } from "$app/paths";
	import type { DisplayOrderStatus } from "$lib/orders/orderDisplay";
	import {
		formatOrderDate,
		getDisplayOrderStatus,
		getDisplayOrderStatusLabelForFulfillment,
		getInvoiceStatusLabel,
		isInvoicePaid,
	} from "$lib/orders/orderDisplay";
	import { displayMm3ToCm3 } from "$lib/units";
	import { getOrderPricing } from "$lib/orders/orderPricing";
	import type { PageProps } from "./$types";
	type Order = NonNullable<PageProps["data"]["orders"][number]>;

	let {
		order,
		onModelClick,
	}: {
		order: Order;
		onModelClick: (modelId: string) => void;
	} = $props();

	const quote = $derived(order.quote);
	const model = $derived(order.activeModel ?? order.currentRevision?.file ?? quote.model);
	const requiresPayment = $derived(Boolean(order.pricedAt) && !isInvoicePaid(order.invoiceStatus));
	const displayStatus = $derived(
		getDisplayOrderStatus(
			order.status ?? "pending",
			order.invoiceStatus,
			Boolean(order.waveInvoiceViewUrl),
			requiresPayment
		)
	);
	const statusLabel = $derived(
		getDisplayOrderStatusLabelForFulfillment(
			displayStatus as DisplayOrderStatus,
			order.fulfillmentMethod
		)
	);
	const orderDateLabel = $derived(formatOrderDate(order.createdAt));
	const invoiceStatusLabel = $derived(
		requiresPayment && !order.waveInvoiceViewUrl
			? "Invoice pending"
			: getInvoiceStatusLabel(order.invoiceStatus)
	);
	const quotePrice = $derived(
		order.status === "pending_review" ||
			order.status === "changes_requested" ||
			order.status === "cancelled"
			? null
			: getOrderPricing({
					pricingMode: order.pricingMode,
					materialSubtotalCents: order.materialSubtotalCents,
					productionSubtotalCents: order.productionSubtotalCents,
					feesSubtotalCents: order.feesSubtotalCents,
					totalCents: order.totalCents,
					totalAmount: order.totalAmount,
					quote: {
						...quote,
						model,
					},
				})
	);
</script>

<!-- <p></p>{JSON.stringify(quote)}</p> -->

<td class="id-column">
	{order.publicId}
</td>
<td class="date-column">
	<p title={order.createdAt.toLocaleString("en-US")}>{orderDateLabel}</p>
</td>
<!-- <p>
		{JSON.stringify(quote)}
	</p> -->
<td class="model">
	<div
		data-no-row-nav
		role="button"
		tabindex="0"
		class="thumbnail-wrapper"
		onclick={(e) => {
			e.stopPropagation();
			onModelClick(model.id);
		}}
		onkeypress={(e) => {
			if (e.key === " " || e.key === "Enter") {
				e.stopPropagation();
				onModelClick(model.id);
			}
		}}
	>
		<img alt="Model thumbnail" src={resolve("/api/thumbnails/[modelId]", { modelId: model.id })} />
	</div>
	<div class="model-meta">
		<p class="breakable" title={model.id}>{model.originalFileName}</p>
		<p class="secondary" title={`${model.volumeMm3} mm3`}>
			{displayMm3ToCm3(model.volumeMm3)}
		</p>
		{#if quote.notes}
			<p class="secondary notes" title={quote.notes}>Notes: {quote.notes}</p>
		{/if}
	</div>
</td>
<td>
	{#if quotePrice}
		<p>${quotePrice.total.toFixed(2)}</p>
		{#if order.waveInvoiceViewUrl}
			<p class="secondary">
				<a href={order.waveInvoiceViewUrl} target="_blank" rel="noopener">View Invoice</a>
			</p>
		{:else if order.waveEstimateViewUrl}
			<p class="secondary">
				<a href={order.waveEstimateViewUrl} target="_blank" rel="noopener">View Estimate</a>
			</p>
		{:else if requiresPayment}
			<p class="secondary">Waiting on customer payment</p>
		{/if}
	{:else}
		<p>Pending review</p>
		<p class="secondary">No price yet</p>
	{/if}
	<!-- <p class="secondary" title={quote.createdAt.toLocaleString()}>
		{quote.createdAt.toLocaleDateString("en-US", {
			month: "short",
			day: "numeric",
			year: "numeric",
		})}
	</p> -->
</td>
<td class="user">
	<p>{order.user?.name}</p>
	<p class="secondary email breakable">{order.user?.email}</p>
	<!-- <p class="secondary email">{quote.models.users?.email}</p> -->
	<!-- <a href={modelDownloadLink} download={quote.modelId}>Download model</a> -->
</td>
<td class="status">
	<span class="status-badge" data-status={displayStatus}>
		{statusLabel}
	</span>
</td>
<td>{invoiceStatusLabel}</td>

<!-- <td class="actions-column">
	<Menu opacity={0.5} />
</td> -->

<style>
	img {
		width: 64px;
		height: 64px;
		aspect-ratio: 1 / 1;
		border: 1px solid lightgray;
		border-radius: 8px;
	}

	.model {
		display: flex;
		gap: 1rem;
	}

	.model-meta {
		display: flex;
		flex-flow: column nowrap;
		justify-content: center;
	}

	td {
		padding: 1rem 0;
	}

	p {
		padding: 0;
		margin: 0;
		margin-bottom: 0.25rem;
	}

	p.secondary {
		opacity: 0.5;
	}

	.notes {
		max-width: 18rem;
		line-height: 1.35;
		opacity: 0.75;
	}

	.status-badge {
		display: inline-flex;
		align-items: center;
		padding: 0.45rem 0.85rem;
		border-radius: 999px;
		font-size: 0.76rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		background: #e2e8f0;
		color: #475569;
		white-space: nowrap;
	}

	.status-badge[data-status="pending_review"] {
		background: #fff7ed;
		color: #c2410c;
	}

	.status-badge[data-status="waiting_payment"] {
		background: #fef3c7;
		color: #92400e;
	}

	.status-badge[data-status="changes_requested"] {
		background: #fef3c7;
		color: #92400e;
	}

	.status-badge[data-status="cancelled"] {
		background: #fee2e2;
		color: #991b1b;
	}

	.status-badge[data-status="pending"] {
		background: #e2e8f0;
		color: #475569;
	}

	.status-badge[data-status="printed"] {
		background: #dbeafe;
		color: #1d4ed8;
	}

	.status-badge[data-status="pickup"] {
		background: #dcfce7;
		color: #166534;
	}

	.status-badge[data-status="complete"] {
		background: #eff6ff;
		color: #1d4ed8;
	}

	.id-column {
		width: 20px;
		text-align: end;
		padding-right: 1rem;
	}

	.date-column {
		white-space: nowrap;
	}
	/* .user {
		width: 100%;
		overflow: hidden;
	} */

	.breakable {
		width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		word-wrap: break-word;
		word-break: break-all;

		max-width: 200px;
	}

	.thumbnail-wrapper:hover {
		position: relative;
		cursor: pointer;
		overflow: hidden;
		filter: brightness(70%);

		transition: 100ms filter;
	}
</style>
