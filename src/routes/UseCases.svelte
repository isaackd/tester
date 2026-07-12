<script lang="ts">
	import RocketIcon from "~icons/ion/rocket-outline";
	import BuildIcon from "~icons/ion/build-outline";
	import SchoolIcon from "~icons/ion/school-outline";
	import CubeIcon from "~icons/ion/cube-outline";

	const useCases = [
		{
			icon: RocketIcon,
			title: "Rapid Prototyping",
			description:
				"Validate product ideas quickly with accurate prints, material options, and fast turnaround.",
		},
		{
			icon: BuildIcon,
			title: "Replacement Parts",
			description:
				"Print durable brackets, adapters, clips, and custom fixtures without waiting on suppliers.",
		},
		{
			icon: CubeIcon,
			title: "Small Batch Production",
			description:
				"Order low-volume production runs without tooling costs or long manufacturing setup times.",
		},
		{
			icon: SchoolIcon,
			title: "Education & Research",
			description:
				"Support student projects, lab equipment, robotics builds, and technical demonstrations.",
		},
	];
</script>

<section class="use-cases-section full-bleed">
	<div class="use-cases-header">
		<!-- <p class="eyebrow">Built for real projects</p> -->
		<h2>Use Cases</h2>
		<p>
			From early prototypes to functional production parts, our workflow helps teams move from idea
			to finished print faster.
		</p>
	</div>

	<div class="use-cases-grid">
		{#each useCases as useCase}
			<article class="use-case-card">
				<div class="icon-box">
					<svelte:component this={useCase.icon} />
				</div>

				<h3>{useCase.title}</h3>
				<p>{useCase.description}</p>
			</article>
		{/each}
	</div>
</section>

<style>
	.use-cases-section {
		width: 100%;
		padding: 6rem 1.5rem;
		background: #ffffff;
		color: #0f172a;
	}

	.use-cases-header {
		max-width: 42rem;
		margin: 0 auto 3.5rem;
		text-align: center;
	}

	.use-cases-header h2 {
		margin: 0;
		font-size: clamp(2rem, 4vw, 3rem);
		line-height: 1.05;
		font-weight: 850;
		letter-spacing: -0.05em;
	}

	.use-cases-header p {
		margin: 1rem 0 0;
		color: #64748b;
		font-size: 1.05rem;
		line-height: 1.7;
	}

	.use-cases-grid {
		max-width: 72rem;
		margin: 0 auto;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 1rem;
	}

	.use-case-card {
		padding: 1.4rem;
		border: 1px solid #e2e8f0;
		border-radius: 1.25rem;
		background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		box-shadow: 0 14px 36px rgba(15, 23, 42, 0.06);
	}

	.icon-box {
		width: 3rem;
		height: 3rem;
		margin-bottom: 1.25rem;
		border-radius: 0.9rem;
		display: grid;
		place-items: center;
		background: #eff6ff;
		color: #2563eb;
	}

	.icon-box :global(svg) {
		width: 1.35rem;
		height: 1.35rem;
	}

	.use-case-card h3 {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.use-case-card p {
		margin: 0.75rem 0 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.6;
	}

	@media (max-width: 950px) {
		.use-cases-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (max-width: 560px) {
		.use-cases-section {
			padding: 4.5rem 1.25rem;
		}

		.use-cases-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
