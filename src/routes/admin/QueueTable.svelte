<script lang="ts">
	import { resolve } from "$app/paths";
	import { goto } from "$app/navigation";
	import ModelViewer from "$lib/ModelViewer.svelte";
	import type { PageProps } from "./$types";
	import QueueTableRow from "./QueueTableRow.svelte";

	type Orders = PageProps["data"]["orders"];

	let { orders }: { orders: Orders } = $props();

	let viewModelId = $state<string | null>(null);

	let dialog: HTMLDialogElement | null = null;

	function onModelClick(modelId: string) {
		const normalizedModelId = modelId.trim();
		if (!normalizedModelId) {
			return;
		}

		viewModelId = normalizedModelId;
		dialog?.showModal();
	}

	const modelDownloadLink = $derived(
		viewModelId ? resolve("/api/files/[filename]", { filename: viewModelId }) : null
	);
</script>

<dialog
	bind:this={dialog}
	onclose={() => {
		viewModelId = null;
	}}
	onmousedown={(e) => {
		if (e.target === e.currentTarget) {
			e.currentTarget.close();
		}
	}}
>
	<div class="modal-content">
		{#if modelDownloadLink}
			<div class="viewer-container">
				<ModelViewer model={viewModelId} />
			</div>
			<div class="modal-actions">
				<button class="secondary" onclick={() => dialog?.close()}>Close</button>
				<a href={modelDownloadLink} download={viewModelId} class="primary-btn"> Download Model </a>
			</div>
		{/if}
	</div>
</dialog>

<div class="table-wrap">
	<table>
		<thead>
			<tr>
				<th class="id-column"></th>
				<th>Order Date</th>
				<th>Model</th>
				<th>Total</th>
				<th>Customer</th>
				<th>Print Status</th>
				<th>Invoice Status</th>
			</tr>
		</thead>
		<tbody>
			{#each orders as order (order.id)}
				<tr
					onclick={(e) => {
						const target = e.target as HTMLElement;
						if (
							target.closest("button") ||
							target.closest("a") ||
							target.closest("[data-no-row-nav]")
						)
							return;
						goto(resolve("/admin/orders/[id]", { id: order.publicId }));
					}}
					class="clickable-row"
				>
					<QueueTableRow {order} {onModelClick} />
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	table {
		width: 100%;
		text-align: left;
		border-collapse: collapse;
		min-width: 60rem;
	}

	thead th {
		padding: 0 1rem 1rem;
		color: #64748b;
		font-size: 0.7rem;
		font-weight: 850;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		border-bottom: 1px solid #e2e8f0;
	}

	tr {
		border-bottom: 1px solid #f1f5f9;
		transition: all 0.2s ease;
	}

	tr.clickable-row {
		cursor: pointer;
	}

	tr:hover {
		background-color: #f8fafc;
	}

	dialog {
		border: none;
		border-radius: 1.5rem;
		padding: 0;
		background: #ffffff;
		box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
		max-width: 40rem;
		width: 90vw;
	}

	dialog::backdrop {
		background: rgba(15, 23, 42, 0.6);
		backdrop-filter: blur(4px);
	}

	.modal-content {
		padding: 1.5rem;
	}

	.viewer-container {
		width: 100%;
		aspect-ratio: 16 / 10;
		background: #f8fafc;
		border-radius: 1rem;
		overflow: hidden;
		border: 1px solid #e2e8f0;
		margin-bottom: 1.5rem;
	}

	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
	}

	.primary-btn,
	.secondary {
		height: 2.8rem;
		padding: 0 1.25rem;
		border-radius: 0.75rem;
		font-size: 0.88rem;
		font-weight: 850;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		text-decoration: none;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.primary-btn {
		background: #2563eb;
		color: #ffffff;
		border: none;
		box-shadow: 0 8px 16px rgba(37, 99, 235, 0.2);
	}

	.primary-btn:hover {
		background: #1d4ed8;
		transform: translateY(-1px);
	}

	.secondary {
		background: #ffffff;
		color: #0f172a;
		border: 1px solid #e2e8f0;
	}

	.secondary:hover {
		background: #f8fafc;
		border-color: #cbd5e1;
	}
</style>
