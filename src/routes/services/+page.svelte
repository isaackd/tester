<script lang="ts">
	import CubeIcon from "~icons/ion/cube-outline";
	import BuildIcon from "~icons/ion/build-outline";
	import ColorPaletteIcon from "~icons/ion/color-palette-outline";
	import FlashIcon from "~icons/ion/flash-outline";
	import ArrowForwardIcon from "~icons/ion/arrow-forward-outline";
	import CheckmarkCircleIcon from "~icons/ion/checkmark-circle-outline";

	const services = [
		{
			icon: CubeIcon,
			title: "Custom 3D Printing",
			description:
				"Upload your model and get it printed in practical materials for hobby projects, prototypes, parts, and creative builds.",
			points: ["PLA, PETG, ABS options", "Multiple colours", "Small and medium parts"],
		},
		{
			icon: FlashIcon,
			title: "Instant Quotes",
			description:
				"Preview pricing quickly based on your model, material, infill, and quantity before placing an order.",
			points: ["Clear pricing", "Adjust settings instantly"],
		},
		{
			icon: ColorPaletteIcon,
			title: "Material Selection",
			description:
				"Choose the right material for your project, whether you need something simple, durable, flexible, or impact-resistant.",
			points: ["Material guidance", "Finish options", "Hobby-friendly choices"],
		},
		{
			icon: BuildIcon,
			title: "Model Review",
			description:
				"We help catch common print issues before production so your part has a better chance of printing cleanly.",
			points: ["Printability checks", "Size review", "Geometry issue detection"],
		},
	];
</script>

<svelte:head>
	<title>Services | Protomass 3D</title>
	<meta
		name="description"
		content="Explore Protomass 3D services including custom 3D printing, instant quotes, material selection, and model review."
	/>
</svelte:head>

<section class="services-page full-bleed">
	<div class="services-hero">
		<p class="eyebrow">Services</p>

		<h1>Simple 3D printing for your next idea</h1>

		<p>
			From hobby builds to useful replacement parts, we make it easy to upload a model, choose a
			material, and get your print started.
		</p>
	</div>

	<div class="services-grid">
		{#each services as service}
			<article class="service-card">
				<div class="service-icon">
					<svelte:component this={service.icon} />
				</div>

				<h2>{service.title}</h2>

				<p>{service.description}</p>

				<ul>
					{#each service.points as point}
						<li>
							<CheckmarkCircleIcon />
							<span>{point}</span>
						</li>
					{/each}
				</ul>
			</article>
		{/each}
	</div>

	<div class="process-card">
		<div>
			<p class="eyebrow">How it works</p>

			<h2>Upload, choose, print</h2>

			<p>
				Start with your model file, pick the material that fits your project, review your quote, and
				we’ll handle the printing.
			</p>
		</div>

		<div class="steps">
			<div>
				<strong>01</strong>
				<span>Upload your model</span>
			</div>

			<div>
				<strong>02</strong>
				<span>Choose material and settings</span>
			</div>

			<div>
				<strong>03</strong>
				<span>Get your part printed</span>
			</div>
		</div>
	</div>

	<div class="cta-card">
		<div>
			<p class="eyebrow">Ready to print?</p>
			<h2>Get an instant quote for your model</h2>
			<p>Upload your file and see pricing in seconds. No signup required to preview your quote.</p>
		</div>

		<a href="/#file-upload" class="cta-button">
			Upload Model
			<ArrowForwardIcon />
		</a>
	</div>
</section>

<style>
	.services-page {
		width: 100%;
		padding: 5.5rem 1.5rem 6rem;
		background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.11), transparent 34rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	.services-hero {
		max-width: 48rem;
		margin: 0 auto 3.5rem;
		text-align: center;
	}

	.eyebrow {
		margin: 0 0 0.75rem;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		color: #08081f;
		font-size: clamp(2.5rem, 6vw, 4.5rem);
		line-height: 0.98;
		font-weight: 900;
		letter-spacing: -0.07em;
	}

	.services-hero p {
		max-width: 40rem;
		margin: 1.2rem auto 0;
		color: #475569;
		font-size: clamp(1rem, 2vw, 1.15rem);
		line-height: 1.75;
	}

	.services-grid {
		max-width: 72rem;
		margin: 0 auto;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 1rem;
	}

	.service-card {
		padding: 1.35rem;
		border: 1px solid #e2e8f0;
		border-radius: 1.35rem;
		background: rgba(255, 255, 255, 0.86);
		box-shadow: 0 18px 44px rgba(15, 23, 42, 0.07);
	}

	.service-icon {
		width: 3rem;
		height: 3rem;
		margin-bottom: 1.15rem;
		border-radius: 0.9rem;
		display: grid;
		place-items: center;
		background: #eff6ff;
		color: #2563eb;
	}

	.service-icon :global(svg) {
		width: 1.35rem;
		height: 1.35rem;
	}

	.service-card h2 {
		margin: 0;
		color: #0f172a;
		font-size: 1.1rem;
		line-height: 1.2;
		font-weight: 850;
		letter-spacing: -0.035em;
	}

	.service-card p {
		margin: 0.75rem 0 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.6;
	}

	ul {
		margin: 1.1rem 0 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.55rem;
	}

	li {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		color: #334155;
		font-size: 0.85rem;
		font-weight: 700;
	}

	li :global(svg) {
		width: 1rem;
		height: 1rem;
		color: #2563eb;
		flex: 0 0 auto;
	}

	.process-card {
		max-width: 72rem;
		margin: 1.25rem auto 0;
		padding: 2rem;
		border: 1px solid #dbeafe;
		border-radius: 1.5rem;
		background:
			radial-gradient(circle at 15% 20%, rgba(37, 99, 235, 0.08), transparent 28rem), #ffffff;
		box-shadow: 0 20px 54px rgba(15, 23, 42, 0.08);
		display: grid;
		grid-template-columns: minmax(0, 0.9fr) minmax(24rem, 1.1fr);
		gap: 2rem;
		align-items: center;
	}

	.process-card h2,
	.cta-card h2 {
		margin: 0;
		color: #08081f;
		font-size: clamp(1.75rem, 4vw, 2.6rem);
		line-height: 1.08;
		font-weight: 900;
		letter-spacing: -0.055em;
	}

	.process-card p:not(.eyebrow),
	.cta-card p:not(.eyebrow) {
		margin: 1rem 0 0;
		color: #64748b;
		font-size: 1rem;
		line-height: 1.7;
	}

	.steps {
		display: grid;
		gap: 0.75rem;
	}

	.steps div {
		padding: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		background: #f8fafc;
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	.steps strong {
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.75rem;
		display: grid;
		place-items: center;
		background: #eff6ff;
		color: #2563eb;
		font-size: 0.85rem;
		font-weight: 900;
	}

	.steps span {
		color: #0f172a;
		font-size: 0.95rem;
		font-weight: 800;
	}

	.cta-card {
		max-width: 72rem;
		margin: 1.25rem auto 0;
		padding: 2rem;
		border-radius: 1.5rem;
		background: #0f172a;
		color: #ffffff;
		box-shadow: 0 24px 60px rgba(15, 23, 42, 0.16);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 2rem;
	}

	.cta-card h2 {
		color: #ffffff;
	}

	.cta-card p:not(.eyebrow) {
		color: #cbd5e1;
		max-width: 42rem;
	}

	.cta-card .eyebrow {
		color: #93c5fd;
	}

	.cta-button {
		height: 3.1rem;
		padding: 0 1.35rem;
		border: 0;
		border-radius: 0.75rem;
		background: #2563eb;
		color: #ffffff;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 850;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		cursor: pointer;
		white-space: nowrap;
		box-shadow: 0 12px 28px rgba(37, 99, 235, 0.28);
		text-decoration: none;
	}

	.cta-button :global(svg) {
		width: 1rem;
		height: 1rem;
	}

	@media (max-width: 1000px) {
		.services-grid {
			grid-template-columns: repeat(2, 1fr);
		}

		.process-card {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 680px) {
		.services-page {
			padding: 4.5rem 1.25rem;
		}

		.services-grid {
			grid-template-columns: 1fr;
		}

		.process-card,
		.cta-card {
			padding: 1.35rem;
		}

		.cta-card {
			flex-direction: column;
			align-items: stretch;
			text-align: center;
		}
	}
</style>
