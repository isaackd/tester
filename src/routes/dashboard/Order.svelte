<script lang="ts">
	import { resolve } from "$app/paths";
	import { formatOrderDate } from "$lib/orders/orderDisplay";
	import { displayMm3ToCm3 } from "$lib/units";
	import type { PageProps } from "./$types";
	import OrderStatusBar from "./OrderStatusBar.svelte";

	type Order = NonNullable<PageProps["data"]["orders"][number]>;

	interface Props {
		order: Order;
	}

	let { order }: Props = $props();
	const model = $derived(order.activeModel ?? order.currentRevision?.file ?? order.quote.model);
	const orderStatus = $derived(order.status ?? "pending");
	const requiresPayment = $derived(
		Boolean(order.pricedAt) && order.invoiceStatus?.toLowerCase() !== "paid"
	);
</script>

<div class="order-card">
	<div class="card-body">
		<div class="model-preview">
			<div class="thumb-wrap">
				<img
					alt="Model thumbnail"
					src={resolve("/api/thumbnails/[modelId]", { modelId: model.id })}
				/>
			</div>
			<div class="model-details">
				<p class="section-kicker">Order {order.publicId}</p>
				<h3>{model.originalFileName}</h3>
				<p class="stats">
					<span>{displayMm3ToCm3(model.volumeMm3)}</span>
					<span class="dot">·</span>
					<span class="price">{order.quote.material.toUpperCase()}</span>
				</p>
			</div>
		</div>

		<p class="meta-copy">Created {formatOrderDate(order.createdAt)}</p>

		<div class="status-wrap">
			<OrderStatusBar
				status={orderStatus}
				invoiceStatus={order.invoiceStatus}
				hasInvoiceLink={Boolean(order.waveInvoiceViewUrl)}
				{requiresPayment}
				error={false}
				orderDate={order.createdAt}
				fulfillmentMethod={order.fulfillmentMethod}
			/>
		</div>
	</div>

	<div class="card-actions">
		<a href={resolve("/orders/[id]", { id: order.publicId })} class="action-link"> View Details </a>
		{#if order.waveInvoiceViewUrl}
			<a href={order.waveInvoiceViewUrl} target="_blank" rel="noopener" class="action-link">
				{order.invoiceStatus?.toLowerCase() === "paid" ? "View Invoice" : "Complete Payment"}
			</a>
		{:else if requiresPayment}
			<a href={resolve("/orders/[id]", { id: order.publicId })} class="action-link">
				Complete Payment
			</a>
		{/if}
	</div>
</div>

<style>
	.order-card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.5rem;
		overflow: hidden;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
	}

	.card-body {
		padding: 1.5rem;
		display: grid;
		gap: 0.85rem;
	}

	.model-preview {
		display: flex;
		gap: 1.25rem;
		align-items: center;
	}

	.thumb-wrap {
		width: 4.5rem;
		height: 4.5rem;
		background: #f8fafc;
		border: 1px solid #f1f5f9;
		border-radius: 1rem;
		overflow: hidden;
		flex-shrink: 0;
	}

	.thumb-wrap img {
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.model-details {
		flex: 1;
		min-width: 0;
	}

	.section-kicker {
		margin: 0 0 0.15rem;
		color: #2563eb;
		font-size: 0.7rem;
		font-weight: 850;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	h3 {
		margin: 0 0 0.25rem;
		font-size: 1.1rem;
		font-weight: 850;
		letter-spacing: -0.03em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.stats {
		margin: 0;
		font-size: 0.85rem;
		color: #64748b;
		font-weight: 650;
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}

	.price {
		color: #0f172a;
		font-weight: 750;
	}

	.dot {
		color: #cbd5e1;
	}

	.meta-copy {
		margin: 0;
		font-size: 0.82rem;
		color: #475569;
		font-weight: 600;
	}

	.status-wrap {
		background: #f8fafc;
		border-radius: 1.1rem;
		padding: 1.1rem;
		border: 1px solid #f1f5f9;
	}

	.card-actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1px;
		background: #e2e8f0;
		border-top: 1px solid #e2e8f0;
	}

	.action-link {
		background: #ffffff;
		height: 3.1rem;
		display: flex;
		align-items: center;
		justify-content: center;
		text-decoration: none;
		color: #475569;
		font-size: 0.85rem;
		font-weight: 850;
		transition: all 0.2s ease;
	}

	.action-link:hover {
		background: #f8fafc;
		color: #2563eb;
	}

	@media (max-width: 480px) {
		.card-actions {
			grid-template-columns: 1fr;
		}
	}
</style>
