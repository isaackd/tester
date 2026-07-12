<script lang="ts">
	import { goto, invalidateAll } from "$app/navigation";
	import { pluralize } from "$lib/util";
	import type { PageProps } from "./$types";
	import QueueTable from "./QueueTable.svelte";
	let { data }: PageProps = $props();

	const activeTab = $derived(data.tab);
	const currentPage = $derived(data.currentPage);
	const totalPages = $derived(data.totalPages);
	const displayedOrders = $derived(data.orders);
	const visibleOrderStart = $derived(
		data.totalOrders === 0 ? 0 : (currentPage - 1) * data.pageSize + 1
	);
	const visibleOrderEnd = $derived(Math.min(currentPage * data.pageSize, data.totalOrders));

	function toCurrency(val: number) {
		return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
	}

	async function navigate(nextTab: "paid" | "payment-pending" | "archived", nextPage: number) {
		const params = new URLSearchParams();
		params.set("tab", nextTab);
		params.set("page", String(nextPage));

		await goto(`/admin?${params.toString()}`, {
			keepFocus: true,
			noScroll: true,
		});
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>Order Queue | Protomass Admin</title>
</svelte:head>

<section class="page full-bleed">
	<div class="shell">
		<header class="page-header">
			<div class="page-heading">
				<div>
					<p class="section-kicker">Admin Dashboard</p>
					<h1>Order Queue</h1>
				</div>
				<div class="header-links">
					<a href="/admin/config" class="secondary-link">Configuration</a>
					<a href="/admin/storage" class="secondary-link">Storage Monitor</a>
				</div>
			</div>
		</header>

		<div class="metrics-grid">
			<div class="metric-card">
				<span>Quoted Awaiting Payment</span>
				<strong>{data.quotedCount}</strong>
			</div>
			<div class="metric-card">
				<span>Paid Orders</span>
				<strong>{data.paidCount}</strong>
			</div>
			<div class="metric-card">
				<span>Ready for Pickup</span>
				<strong>{data.pendingPickupCount}</strong>
			</div>
			<div class="metric-card primary">
				<span>Queue Value</span>
				<strong>{toCurrency(data.queueValue)}</strong>
			</div>
		</div>

		<div class="tab-header">
			<div class="tabs">
				<button class:active={activeTab === "paid"} onclick={() => navigate("paid", 1)}>
					Paid
					<span class="count">{data.paidCount}</span>
				</button>
				<button
					class:active={activeTab === "payment-pending"}
					onclick={() => navigate("payment-pending", 1)}
				>
					Payment Pending
					<span class="count">{data.paymentPendingCount}</span>
				</button>
				<button class:active={activeTab === "archived"} onclick={() => navigate("archived", 1)}>
					Archived
					<span class="count">{data.archivedCount}</span>
				</button>
			</div>

			<p class="status-summary">
				{#if data.totalOrders > 0}
					Showing {visibleOrderStart}-{visibleOrderEnd} of {pluralize(data.totalOrders, "order")}
				{:else}
					Showing 0 orders
				{/if}
			</p>
		</div>

		<div class="table-container">
			{#if displayedOrders.length > 0}
				<QueueTable orders={displayedOrders} />

				{#if totalPages > 1}
					<div class="pagination" aria-label="Orders pagination">
						<button
							class="pagination-btn"
							type="button"
							disabled={currentPage === 1}
							onclick={() => navigate(activeTab, Math.max(1, currentPage - 1))}
						>
							Previous
						</button>

						<p class="pagination-status">Page {currentPage} of {totalPages}</p>

						<button
							class="pagination-btn"
							type="button"
							disabled={currentPage === totalPages}
							onclick={() => navigate(activeTab, Math.min(totalPages, currentPage + 1))}
						>
							Next
						</button>
					</div>
				{/if}
			{:else}
				<div class="empty-table">
					<p>No orders found in this category.</p>
				</div>
			{/if}
		</div>
	</div>
</section>

<style>
	.page {
		width: 100%;
		padding: 4rem 1.5rem 6rem;
		background:
			radial-gradient(circle at top left, rgba(37, 99, 235, 0.08), transparent 40rem),
			radial-gradient(circle at 85% 10%, rgba(14, 165, 233, 0.05), transparent 25rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		min-height: 100vh;
		color: #0f172a;
	}

	.shell {
		max-width: 80rem;
		margin: 0 auto;
	}

	.page-header {
		margin-bottom: 3rem;
	}

	.page-heading {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.header-links {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	h1 {
		margin: 0;
		font-size: 2.5rem;
		font-weight: 900;
		letter-spacing: -0.05em;
	}

	.section-kicker {
		margin: 0 0 0.5rem;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.status-summary {
		margin: 0.5rem 0 0;
		color: #64748b;
		font-weight: 600;
	}

	.secondary-link {
		display: inline-flex;
		align-items: center;
		height: 2.6rem;
		padding: 0 1rem;
		border-radius: 0.75rem;
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #0f172a;
		font-size: 0.88rem;
		font-weight: 850;
		text-decoration: none;
		transition: all 0.15s ease;
	}

	.secondary-link:hover {
		border-color: #93c5fd;
		color: #2563eb;
	}

	.metrics-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 1.25rem;
		margin-bottom: 3rem;
	}

	.metric-card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.25rem;
		padding: 1.5rem;
		box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
	}

	.metric-card.primary {
		background: #eff6ff;
		border-color: #bfdbfe;
	}

	.metric-card span {
		display: block;
		font-size: 0.75rem;
		font-weight: 850;
		text-transform: uppercase;
		color: #64748b;
		letter-spacing: 0.05em;
		margin-bottom: 0.5rem;
	}

	.metric-card strong {
		font-size: 1.75rem;
		font-weight: 900;
		letter-spacing: -0.04em;
		color: #0f172a;
	}

	.tab-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 1rem;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.tabs {
		display: flex;
		background: #f1f5f9;
		padding: 0.3rem;
		border-radius: 0.85rem;
		gap: 0.2rem;
	}

	.tabs button {
		border: 0;
		background: transparent;
		padding: 0.6rem 1.25rem;
		border-radius: 0.65rem;
		font-size: 0.88rem;
		font-weight: 850;
		color: #64748b;
		cursor: pointer;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		transition: all 0.15s ease;
	}

	.tabs button.active {
		background: #ffffff;
		color: #2563eb;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
	}

	.tabs .count {
		background: #e2e8f0;
		color: #475569;
		font-size: 0.7rem;
		padding: 0.15rem 0.45rem;
		border-radius: 99px;
	}

	.tabs button.active .count {
		background: #dbeafe;
		color: #2563eb;
	}

	.table-container {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.5rem;
		padding: 1.5rem;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
		overflow-x: auto;
	}

	.empty-table {
		padding: 4rem 2rem;
		text-align: center;
		color: #94a3b8;
		font-weight: 600;
		font-size: 0.95rem;
	}

	.pagination {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-top: 1.25rem;
		padding-top: 1.25rem;
		border-top: 1px solid #e2e8f0;
		flex-wrap: wrap;
	}

	.pagination-status {
		margin: 0;
		color: #475569;
		font-size: 0.9rem;
		font-weight: 700;
	}

	.pagination-btn {
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #0f172a;
		padding: 0.7rem 1rem;
		border-radius: 0.8rem;
		font-size: 0.88rem;
		font-weight: 800;
		cursor: pointer;
		transition: all 0.15s ease;
	}

	.pagination-btn:hover:enabled {
		border-color: #93c5fd;
		color: #2563eb;
	}

	.pagination-btn:disabled {
		cursor: not-allowed;
		opacity: 0.45;
	}
</style>
