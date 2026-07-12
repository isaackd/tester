<script lang="ts">
	import type { PageProps } from "./$types";
	import Order from "./Order.svelte";
	import Quote from "./Quote.svelte";

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Dashboard | Protomass 3D</title>
</svelte:head>

<section class="page full-bleed">
	<div class="shell">
		{#if data.session?.user?.isAdmin}
			<div class="admin-shortcut">
				<a href="/admin">Admin Panel</a>
			</div>
		{/if}

		<header class="page-header">
			<p class="section-kicker">Dashboard</p>
			{#if data.session?.user?.email}
				<p class="signed-in-as">Signed in as {data.session.user.email}</p>
			{/if}
			<!-- <h1>Welcome back, {data.session?.user?.name?.split(" ")[0] ?? "User"}</h1> -->
		</header>

		<div class="dashboard-section">
			<div class="section-head">
				<h2>Your Orders</h2>
			</div>

			{#if data.orders.length > 0}
				<div class="order-list">
					{#each data.orders as order}
						<Order {order} />
					{/each}
				</div>
			{:else}
				<div class="empty-state-panel">
					<p>You have no submitted orders yet.</p>
					<a href="/#file-upload" class="primary-btn">Start a new quote</a>
				</div>
			{/if}
		</div>

		<div class="dashboard-section">
			<div class="section-head">
				<h2>Active Quotes</h2>
			</div>

			{#if data.quotes.length > 0}
				<div class="quote-list">
					{#each data.quotes as quote}
						<Quote {quote} />
					{/each}
				</div>
			{:else}
				<div class="empty-state-panel">
					<p>You have no active quotes right now.</p>
					<a href="/#file-upload" class="primary-btn">Start a new quote</a>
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

	.section-kicker {
		margin: 0 0 0.5rem;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.signed-in-as {
		margin: 0;
		color: #475569;
		font-size: 0.95rem;
		font-weight: 500;
	}

	.dashboard-section {
		margin-bottom: 4rem;
	}

	.section-head {
		margin-bottom: 1.5rem;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid #e2e8f0;
	}

	h2 {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.admin-shortcut {
		margin-bottom: 2rem;
	}

	.admin-shortcut a {
		display: inline-flex;
		align-items: center;
		height: 2.4rem;
		padding: 0 1rem;
		border-radius: 0.65rem;
		background: #eff6ff;
		color: #2563eb;
		font-size: 0.85rem;
		font-weight: 850;
		text-decoration: none;
		border: 1px solid #bfdbfe;
		transition: all 0.2s ease;
	}

	.admin-shortcut a:hover {
		background: #dbeafe;
		transform: translateY(-1px);
	}

	.empty-state-panel {
		padding: 3rem;
		text-align: center;
		background: rgba(255, 255, 255, 0.5);
		border: 1px dashed #cbd5e1;
		border-radius: 1.5rem;
		color: #64748b;
	}

	.order-list {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}

	.quote-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		gap: 1.25rem;
		align-items: start;
	}

	.primary-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		height: 2.5rem;
		padding: 0 1.25rem;
		border-radius: 0.75rem;
		font-size: 0.88rem;
		font-weight: 850;
		text-decoration: none;
		transition: all 0.2s ease;
	}

	.primary-btn {
		background: #2563eb;
		color: #ffffff;
		box-shadow: 0 8px 20px rgba(37, 99, 235, 0.2);
		margin-top: 1rem;
	}

	.primary-btn:hover {
		background: #1d4ed8;
		transform: translateY(-1px);
	}

	@media (max-width: 640px) {
		.quote-list {
			grid-template-columns: 1fr;
		}
	}
</style>
