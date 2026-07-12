<script lang="ts">
	import ModelViewer from "$lib/ModelViewer.svelte";

	interface Props {
		modelId: string;
		originalFileName: string;
		quantity: number;
		downloadLink?: string | null;
		downloadFilename?: string | null;
	}

	let {
		modelId,
		originalFileName,
		quantity,
		downloadLink = null,
		downloadFilename = null,
	}: Props = $props();
</script>

<div class="card viewer-card">
	<div class="viewer-wrap">
		<ModelViewer model={modelId} fullWidth={true} />
	</div>
	<div class="card-body specs-grid">
		<div class="spec-item">
			<span>Filename</span>
			<strong>{originalFileName}</strong>
		</div>
		<div class="spec-item">
			<span>Quantity</span>
			<strong>x{quantity}</strong>
		</div>
	</div>
	{#if downloadLink && downloadFilename}
		<div class="card-actions">
			<a href={downloadLink} download={downloadFilename} class="secondary-btn">
				Download Model File
			</a>
		</div>
	{/if}
</div>

<style>
	.card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.5rem;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
		overflow: hidden;
	}

	.viewer-wrap {
		aspect-ratio: 16 / 9;
		background: #f8fafc;
		border-bottom: 1px solid #f1f5f9;
		width: 100%;
	}

	.card-body {
		padding: 1.5rem;
	}

	.card-actions {
		padding: 0 1.5rem 1.5rem;
	}

	.specs-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.5rem;
	}

	.spec-item span {
		display: block;
		font-size: 0.7rem;
		font-weight: 850;
		text-transform: uppercase;
		color: #64748b;
		margin-bottom: 0.25rem;
	}

	.spec-item strong {
		color: #0f172a;
	}

	.secondary-btn {
		height: 3rem;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 0.85rem;
		text-decoration: none;
		font-weight: 850;
		font-size: 0.9rem;
		background: #ffffff;
		border: 1px solid #e2e8f0;
		color: #475569;
	}

	@media (max-width: 640px) {
		.specs-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
