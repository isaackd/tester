<script lang="ts">
	import AddIcon from "~icons/ion/add-outline";
	import CloseIcon from "~icons/ion/close-outline";
	import { materialIdToSlug } from "$lib/materialSlugs";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	type MaterialOption = (typeof data.materialConfig)[number];

	const allMaterials = $derived(data.materialConfig);
	let selectedIds = $state<string[]>([]);
	let materialToAdd = $state("");

	$effect(() => {
		const validMaterialIds = new Set(allMaterials.map((material) => material.id));
		const nextSelectedIds = selectedIds.filter((id) => validMaterialIds.has(id)).slice(0, 3);

		if (nextSelectedIds.length === 0) {
			selectedIds = allMaterials.slice(0, 2).map((material) => material.id);
			return;
		}

		if (nextSelectedIds.length !== selectedIds.length) {
			selectedIds = nextSelectedIds;
		}
	});

	const selectedMaterials = $derived(
		selectedIds
			.map((id) => allMaterials.find((material) => material.id === id))
			.filter((material): material is MaterialOption => Boolean(material))
	);

	const availableMaterials = $derived(
		allMaterials.filter((material) => !selectedIds.includes(material.id))
	);

	$effect(() => {
		if (availableMaterials.some((material) => material.id === materialToAdd)) {
			return;
		}

		materialToAdd = availableMaterials[0]?.id ?? "";
	});

	function addMaterial() {
		if (!materialToAdd || selectedIds.length >= 3) {
			return;
		}

		selectedIds = [...selectedIds, materialToAdd];
		materialToAdd = availableMaterials.find((material) => material.id !== materialToAdd)?.id ?? "";
	}

	function removeMaterial(id: string) {
		if (selectedIds.length <= 1) {
			return;
		}

		selectedIds = selectedIds.filter((selectedId) => selectedId !== id);
		if (!materialToAdd) {
			materialToAdd = id;
		}
	}

	function formatPricePerCm3(pricePerMm3: number) {
		return `$${(pricePerMm3 * 1000).toFixed(2)}`;
	}

	function formatPricePerGram(pricePerMm3: number, densityGramsPerCm3: number) {
		return `$${((pricePerMm3 * 1000) / densityGramsPerCm3).toFixed(2)}`;
	}
</script>

<svelte:head>
	<title>Compare Materials | Protomass 3D</title>
</svelte:head>

<section class="compare-page full-bleed">
	<div class="container">
		<header class="hero">
			<p class="eyebrow">Material comparison</p>
			<h1>Compare materials before you print</h1>
			<p>
				Choose up to three materials and compare the actual configured details used across the site:
				description, tags, best-fit use cases, density, and pricing inputs.
			</p>
		</header>

		<section class="picker-panel">
			<div class="selected-list">
				{#each selectedMaterials as material}
					<div class="selected-card">
						<div>
							<strong>{material.title}</strong>
							<span>{material.shortTitle}</span>
						</div>

						<button
							type="button"
							onclick={() => removeMaterial(material.id)}
							disabled={selectedIds.length <= 1}
							aria-label={`Remove ${material.title}`}
						>
							<CloseIcon />
						</button>
					</div>
				{/each}
			</div>

			{#if selectedIds.length < 3 && availableMaterials.length > 0}
				<div class="add-material">
					<select bind:value={materialToAdd}>
						{#each availableMaterials as material}
							<option value={material.id}>{material.title}</option>
						{/each}
					</select>

					<button type="button" onclick={addMaterial}>
						<AddIcon />
						Add Material
					</button>
				</div>
			{/if}
		</section>

		<div class="compare-grid">
			{#each selectedMaterials as material}
				<article class="material-column">
					<div class="material-top">
						<div>
							<h2>{material.title}</h2>
							<p>{material.shortTitle}</p>
						</div>
						<a href={`/materials/${materialIdToSlug(material.id)}`}>Open guide</a>
					</div>

					<div class="detail-block">
						<span class="label">Description</span>
						<p>{material.description}</p>
					</div>

					<div class="detail-block">
						<span class="label">Best for</span>
						<p>{material.bestFor}</p>
					</div>

					<div class="detail-block">
						<span class="label">Tags</span>
						<div class="tags">
							{#each material.extra.tags as tag}
								<span>{tag}</span>
							{/each}
						</div>
					</div>

					<div class="metric-grid">
						<div>
							<span>Price / mm3</span>
							<strong>${material.pricePerMm3}</strong>
						</div>
						<div>
							<span>Price / cm3</span>
							<strong>{formatPricePerCm3(material.pricePerMm3)}</strong>
						</div>
						<div>
							<span>Density</span>
							<strong>{material.densityGramsPerCm3} g/cm3</strong>
						</div>
						<div>
							<span>Derived / g</span>
							<strong
								>{formatPricePerGram(material.pricePerMm3, material.densityGramsPerCm3)}</strong
							>
						</div>
					</div>
				</article>
			{/each}
		</div>
	</div>
</section>

<style>
	.compare-page {
		min-height: 100vh;
		padding: 4rem 1.5rem 6rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.1), transparent 34rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	.container {
		max-width: 76rem;
		margin: 0 auto;
	}

	.hero {
		max-width: 52rem;
		margin-bottom: 2rem;
	}

	.eyebrow {
		margin: 0 0 1rem;
		color: #64748b;
		font-size: 0.72rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		color: #08081f;
		font-size: clamp(2.4rem, 5vw, 4rem);
		line-height: 1;
		font-weight: 900;
		letter-spacing: -0.06em;
	}

	.hero > p:last-child {
		margin: 1rem 0 0;
		color: #475569;
		font-size: 1.08rem;
		line-height: 1.7;
	}

	.picker-panel,
	.material-column {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.25rem;
		box-shadow: 0 16px 38px rgba(15, 23, 42, 0.05);
	}

	.picker-panel {
		padding: 1rem;
		display: grid;
		gap: 1rem;
		margin-bottom: 1.25rem;
	}

	.selected-list {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}

	.selected-card {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-width: 14rem;
		padding: 0.85rem 1rem;
		border: 1px solid #dbe7f3;
		border-radius: 0.95rem;
		background: #f8fbff;
	}

	.selected-card strong,
	.material-top h2 {
		display: block;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.selected-card span,
	.material-top p {
		display: block;
		margin-top: 0.2rem;
		color: #64748b;
		font-size: 0.86rem;
		font-weight: 700;
	}

	.selected-card button {
		border: none;
		background: transparent;
		color: #475569;
		cursor: pointer;
	}

	.selected-card button:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.add-material {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	.add-material select,
	.add-material button {
		height: 2.8rem;
		border-radius: 0.85rem;
		font: inherit;
	}

	.add-material select {
		min-width: 14rem;
		padding: 0 0.9rem;
		border: 1px solid #cbd5e1;
		background: #ffffff;
	}

	.add-material button {
		border: 0;
		padding: 0 1rem;
		background: linear-gradient(135deg, #2563eb, #0ea5e9);
		color: #ffffff;
		font-weight: 850;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		cursor: pointer;
	}

	.compare-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
		gap: 1rem;
	}

	.material-column {
		padding: 1.15rem;
		display: grid;
		gap: 1rem;
	}

	.material-top {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
	}

	.material-top h2 {
		margin: 0;
		font-size: 1.2rem;
	}

	.material-top a {
		color: #2563eb;
		font-size: 0.85rem;
		font-weight: 800;
		text-decoration: none;
		white-space: nowrap;
	}

	.detail-block .label,
	.metric-grid span {
		display: block;
		color: #64748b;
		font-size: 0.72rem;
		font-weight: 850;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.detail-block p {
		margin: 0.4rem 0 0;
		color: #334155;
		line-height: 1.6;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.55rem;
		margin-top: 0.55rem;
	}

	.tags span {
		display: inline-flex;
		align-items: center;
		height: 2rem;
		padding: 0 0.8rem;
		border-radius: 999px;
		background: #eff6ff;
		color: #1d4ed8;
		font-size: 0.8rem;
		font-weight: 800;
	}

	.metric-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		padding-top: 0.2rem;
	}

	.metric-grid div {
		padding: 0.9rem;
		border-radius: 0.95rem;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
	}

	.metric-grid strong {
		display: block;
		margin-top: 0.35rem;
		font-size: 1rem;
		font-weight: 850;
		letter-spacing: -0.03em;
		color: #0f172a;
	}

	@media (max-width: 640px) {
		.compare-page {
			padding: 3rem 1rem 5rem;
		}

		.metric-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
