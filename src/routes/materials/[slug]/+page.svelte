<script lang="ts">
	import CheckmarkCircleIcon from "~icons/ion/checkmark-circle-outline";
	import { getMaterialPalette } from "$lib/materialColors";
	import { getMaterialCategory } from "$lib/materialSlugs";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const material = $derived(data.material);
	const materialHref = $derived(`/materials/${data.slug}`);
	const colorPalette = $derived(getMaterialPalette(material));
	const category = $derived(getMaterialCategory(material));
</script>

<svelte:head>
	<title>{material.title} Material Guide | Protomass 3D</title>
</svelte:head>

<section class="material-page full-bleed">
	<div class="container">
		<nav class="breadcrumb" aria-label="Breadcrumb">
			<a href="/materials">Materials</a>
			<span aria-hidden="true">›</span>
			<a href={materialHref}>{material.shortTitle}</a>
		</nav>

		<header class="hero">
			<h1>{material.title}</h1>
			<p class="full-name">{category}</p>
			<p>{material.description}</p>
		</header>

		<div class="page-grid">
			<main>
				<section class="panel">
					<h2>When To Choose It</h2>
					<ul class="plus-list">
						<li><CheckmarkCircleIcon /> {material.bestFor}</li>
						<li><CheckmarkCircleIcon /> {material.description}</li>
						{#each material.extra.whenToChoose as reason}
							<li><CheckmarkCircleIcon /> {reason}</li>
						{/each}
					</ul>
				</section>

				<section class="help-inline">
					<h2>Need a recommendation?</h2>
					<p>
						If you are choosing between materials, tell us how the part will be used and we can help
						match it to the right balance of strength, finish, and durability.
					</p>
					<a href="/contact">Get help choosing →</a>
				</section>
			</main>

			<aside>
				<section class="panel sidebar">
					<h2>Material Summary</h2>

					<div class="summary-list">
						<article>
							<h3>Short title</h3>
							<p>{material.shortTitle}</p>
						</article>
						<article>
							<h3>Category</h3>
							<p>{category}</p>
						</article>
						<article>
							<h3>Best for</h3>
							<p>{material.bestFor}</p>
						</article>
					</div>

					<div class="summary-highlights">
						<h3>Highlights</h3>
						<div class="tags">
							{#each material.extra.tags as tag}
								<span>{tag}</span>
							{/each}
						</div>
					</div>
				</section>

				<section class="panel sidebar">
					<h2>Available Colors</h2>

					<div class="color-grid">
						{#each colorPalette as color}
							<div class="color">
								<span class="swatch" style={`background: ${color.hex}`}></span>
								<strong>{color.label}</strong>
							</div>
						{/each}
					</div>
				</section>
			</aside>
		</div>
	</div>
</section>

<style>
	.material-page {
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

	.breadcrumb {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0 0 1.2rem;
		color: #64748b;
		font-size: 0.72rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.breadcrumb a {
		color: inherit;
		text-decoration: none;
	}

	.breadcrumb a:hover {
		color: #2563eb;
	}

	.hero {
		max-width: 48rem;
		margin-bottom: 2.5rem;
	}

	h1 {
		margin: 0;
		color: #08081f;
		font-size: clamp(2.4rem, 5vw, 4rem);
		line-height: 1;
		font-weight: 900;
		letter-spacing: -0.06em;
	}

	.full-name {
		margin: 0.7rem 0 0;
		color: #64748b;
		font-size: 0.92rem;
		font-weight: 850;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}

	.hero > p:last-child {
		margin: 1rem 0 0;
		color: #475569;
		font-size: 1.08rem;
		line-height: 1.7;
	}

	.page-grid {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(18rem, 1fr);
		gap: 1.35rem;
		align-items: start;
	}

	.panel {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.25rem;
		box-shadow: 0 16px 38px rgba(15, 23, 42, 0.05);
	}

	main,
	aside {
		display: grid;
		gap: 1.2rem;
	}

	.panel {
		padding: 1.2rem;
	}

	.panel h2 {
		margin: 0 0 0.95rem;
		font-size: 1.1rem;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
	}

	.tags span {
		display: inline-flex;
		align-items: center;
		height: 2.1rem;
		padding: 0 0.85rem;
		border-radius: 999px;
		background: #eff6ff;
		color: #1d4ed8;
		font-size: 0.8rem;
		font-weight: 800;
	}

	.plus-list {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.75rem;
	}

	.plus-list li {
		display: flex;
		align-items: flex-start;
		gap: 0.7rem;
		color: #334155;
		line-height: 1.6;
	}

	.plus-list :global(svg) {
		flex: 0 0 auto;
		width: 1.05rem;
		height: 1.05rem;
		margin-top: 0.15rem;
		color: #166534;
	}

	.help-inline {
		padding: 1.4rem;
		border-radius: 1.3rem;
		background: #0f172a;
		color: #e2e8f0;
	}

	.help-inline h2 {
		margin: 0;
		color: #ffffff;
		font-size: 1.22rem;
	}

	.help-inline p {
		margin: 0.8rem 0 0;
		line-height: 1.7;
	}

	.help-inline a {
		display: inline-flex;
		margin-top: 1rem;
		color: #93c5fd;
		font-weight: 800;
		text-decoration: none;
	}

	.summary-list {
		display: grid;
		gap: 1rem;
	}

	.summary-list article h3 {
		margin: 0 0 0.3rem;
		font-size: 0.95rem;
		font-weight: 800;
	}

	.summary-list article p {
		margin: 0;
		color: #475569;
		line-height: 1.55;
	}

	.summary-highlights {
		margin-top: 1.25rem;
		padding-top: 1.25rem;
		border-top: 1px solid #e2e8f0;
	}

	.summary-highlights h3 {
		margin: 0 0 0.8rem;
		font-size: 0.95rem;
		font-weight: 800;
	}

	.color-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
	}

	.color {
		display: grid;
		gap: 0.45rem;
	}

	.swatch {
		display: block;
		width: 100%;
		height: 3rem;
		border-radius: 0.9rem;
		border: 1px solid #dbe4ee;
	}

	.color strong {
		font-size: 0.85rem;
		font-weight: 800;
		color: #334155;
	}

	@media (max-width: 900px) {
		.page-grid {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 640px) {
		.material-page {
			padding: 3rem 1rem 5rem;
		}

		.color-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
