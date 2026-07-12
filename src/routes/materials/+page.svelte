<script lang="ts">
	import { getMaterialCategory, materialIdToSlug } from "$lib/materialSlugs";
	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	const materialGroups = $derived.by(() => {
		const grouped = new Map<
			string,
			{
				label: string;
				description: string;
				materials: Array<{
					name: string;
					href: string;
					summary: string;
					tags: string[];
					bestFor: string;
				}>;
			}
		>();

		for (const material of data.materialConfig) {
			const label = getMaterialCategory(material);
			const description =
				label === "Resins"
					? "Best for high-detail, smooth surface prints and visual prototypes."
					: "Best for functional parts, prototypes, hobby prints, and everyday use.";

			if (!grouped.has(label)) {
				grouped.set(label, {
					label,
					description,
					materials: [],
				});
			}

			grouped.get(label)?.materials.push({
				name: material.title,
				href: `/materials/${materialIdToSlug(material.id)}`,
				summary: material.description,
				tags: material.extra.tags,
				bestFor: material.bestFor,
			});
		}

		return Array.from(grouped.values());
	});
</script>

<svelte:head>
	<title>Materials | Protomass 3D</title>
	<meta
		name="description"
		content="Compare 3D printing materials for strength, heat resistance, flexibility, finish, and real-world use."
	/>
</svelte:head>

<section class="materials-page full-bleed">
	<div class="container">
		<header class="hero">
			<p class="eyebrow">Materials</p>
			<h1>Choose the right material for your print.</h1>
			<p>
				Compare common 3D printing materials by how they actually behave: strength, heat,
				flexibility, finish, and where they make sense.
			</p>
		</header>

		<!-- <section class="quick-guide">
			<h2>Not sure where to start?</h2>

			<div>
				<p><strong>PLA</strong> is best for most simple prints.</p>
				<p><strong>PETG</strong> is better for durable functional parts.</p>
				<p><strong>ASA</strong> is the better choice for outdoor use.</p>
				<p><strong>Resin</strong> is best when detail and surface finish matter most.</p>
			</div>
		</section> -->

		{#each materialGroups as group}
			<section class="material-group">
				<div class="group-heading">
					<h2>{group.label}</h2>
					<p>{group.description}</p>
				</div>

				<div class="material-grid">
					{#each group.materials as material}
						<a class="material-card" href={material.href}>
							<div class="card-top">
								<h3>{material.name}</h3>
							</div>

							<p class="summary">{material.summary}</p>

							<div class="tags">
								{#each material.tags as tag}
									<span>{tag}</span>
								{/each}
							</div>

							<p class="best-for">
								<strong>Best for:</strong>
								{material.bestFor}
							</p>
						</a>
					{/each}
				</div>
			</section>
		{/each}
	</div>
</section>

<style>
	.materials-page {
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

	.material-group + .material-group {
		margin-top: 3.25rem;
	}

	.group-heading {
		max-width: 42rem;
		margin-bottom: 1.25rem;
	}

	.group-heading h2 {
		margin: 0;
		color: #08081f;
		font-size: 1.65rem;
		font-weight: 900;
		letter-spacing: -0.04em;
	}

	.group-heading p {
		margin: 0.45rem 0 0;
		color: #64748b;
		line-height: 1.6;
	}

	.material-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1rem;
	}

	.material-card {
		display: flex;
		flex-direction: column;
		min-height: 16rem;
		padding: 1.35rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.95rem;
		background: #ffffff;
		box-shadow: 0 16px 42px rgba(15, 23, 42, 0.055);
		text-decoration: none;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.material-card:hover {
		transform: translateY(-2px);
		border-color: #bfdbfe;
		box-shadow: 0 20px 48px rgba(15, 23, 42, 0.08);
	}

	.card-top {
		display: flex;
		align-items: start;
	}

	h3 {
		margin: 0;
		color: #08081f;
		font-size: 1.4rem;
		font-weight: 900;
		letter-spacing: -0.04em;
	}

	.summary {
		margin: 0.9rem 0 0;
		color: #475569;
		font-size: 0.95rem;
		line-height: 1.55;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-top: 1.1rem;
	}

	.tags span {
		padding: 0.35rem 0.62rem;
		border-radius: 999px;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
		color: #475569;
		font-size: 0.68rem;
		font-weight: 850;
		text-transform: uppercase;
	}

	.best-for {
		margin: auto 0 0;
		padding-top: 1.2rem;
		color: #64748b;
		font-size: 0.88rem;
		line-height: 1.5;
	}

	.best-for strong {
		color: #0f172a;
	}

	@media (max-width: 1000px) {
		.material-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (max-width: 700px) {
		.materials-page {
			padding: 2.5rem 1rem 4rem;
		}

		.material-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
