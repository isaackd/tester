<script lang="ts">
	import MaterialCard from "$lib/MaterialCard.svelte";
	import ModelViewer from "$lib/ModelViewer.svelte";
	import {
		materialConfigToCatalog,
		type MaterialConfig,
		type MaterialDefinition,
	} from "$lib/materials";
	import SparklesIcon from "~icons/ion/Sparkles";
	import ArrowForwardIcon from "~icons/ion/arrow-forward-outline";

	interface Props {
		materialConfig: MaterialConfig;
	}

	let { materialConfig }: Props = $props();
	const materials = $derived(materialConfigToCatalog(materialConfig));
	const materialList = $derived(Object.values(materials));
	let selectedMaterial = $state("pla");

	$effect(() => {
		if (!materialList.some((material) => material.id === selectedMaterial)) {
			selectedMaterial = materialList[0]?.id ?? "pla";
		}
	});

	function selectMaterial(mat: MaterialDefinition) {
		selectedMaterial = mat.id;
	}
</script>

<section class="customization-section full-bleed">
	<div class="customization-header">
		<!-- <div class="icon-badge">
			<SparklesIcon />
		</div> -->

		<!-- <p class="eyebrow">Materials & finishes</p> -->

		<h2>All the customization you need</h2>

		<p>
			Choose from practical materials, colours, and finishes built for real prototypes and
			functional parts.
		</p>

		<a href="/materials" class="material-guide-link">
			Material Guide
			<ArrowForwardIcon />
		</a>
	</div>

	<div class="customization-content">
		<div class="model-materials">
			<ModelViewer model="/models/rounded_cube.obj" />
		</div>
		<ul>
			{#each materialList.slice(0, 3) as mat}
				<li>
					<MaterialCard
						title={mat.title}
						description={mat.description}
						selected={selectedMaterial === mat.id}
						tags={mat.extra.tags}
						onclick={() => selectMaterial(mat)}
					/>
				</li>
			{/each}
		</ul>
	</div>

	<!-- <p class="upload-note">Upload your model to see a full list of materials currently offered.</p> -->
</section>

<style>
	.customization-section {
		width: 100%;
		padding: 6rem 1.5rem;
		background:
			radial-gradient(circle at 15% 15%, rgba(37, 99, 235, 0.08), transparent 28rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	.customization-header {
		max-width: 46rem;
		margin: 0 auto 3.25rem;
		text-align: center;
	}

	ul {
		display: grid;
		gap: 0.75rem;
		padding: 0;
		margin: 0;
		list-style-type: none;
	}

	li {
		margin: 0;
	}

	h2 {
		margin: 0;
		font-size: clamp(2rem, 4vw, 3rem);
		line-height: 1.08;
		font-weight: 900;
		letter-spacing: -0.055em;
	}

	.customization-header p {
		margin: 1rem auto 0;
		max-width: 38rem;
		color: #475569;
		font-size: 1.05rem;
		line-height: 1.7;
	}

	.material-guide-link {
		height: 3rem;
		margin-top: 1.5rem;
		padding: 0 1.2rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.75rem;
		background: #ffffff;
		color: #0f172a;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 850;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		cursor: pointer;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
		text-decoration: none;
	}

	.material-guide-link :global(svg) {
		width: 1rem;
		height: 1rem;
	}

	.customization-content {
		max-width: 72rem;
		margin: 0 auto;
		display: grid;
		grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
		gap: 0.5rem;
		align-items: start;
	}

	.model-materials {
		min-width: 0;
	}

	ul {
		min-width: 0;
	}

	@media (max-width: 850px) {
		.customization-section {
			padding: 4.5rem 1.25rem;
		}

		.customization-content {
			grid-template-columns: 1fr;
		}
	}
</style>
