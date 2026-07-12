<script lang="ts">
	import CloudUploadIcon from "~icons/ion/cloud-upload-outline";
	import ColorPaletteIcon from "~icons/ion/color-palette-outline";
	import TruckIcon from "~icons/ion/car-outline";

	const steps = [
		{
			icon: CloudUploadIcon,
			title: "1. Upload Model",
			description:
				"Securely upload your CAD designs. Our system automatically checks for printability errors.",
		},
		{
			icon: ColorPaletteIcon,
			title: "2. Choose Material",
			description:
				"Select from our curated list of high-performance polymers tailored to your needs.",
		},
		{
			icon: TruckIcon,
			title: "3. We Print & Ship",
			description:
				"Precision printing begins immediately. Track your parts from the bed to your door.",
		},
	];
</script>

<section class="process-section full-bleed">
	<div class="process-header">
		<h2>From Design to Doorstep</h2>
		<p>A streamlined process engineered for technical efficiency.</p>
	</div>

	<div class="steps">
		{#each steps as step}
			<article class="step">
				<div class="icon-box">
					<svelte:component this={step.icon} />
				</div>

				<h3>{step.title}</h3>
				<p>{step.description}</p>
			</article>
		{/each}
	</div>
</section>

<style>
	.process-section {
		width: 100%;
		padding: 6rem 1.5rem;
		background: #f8fafc;
		color: #0f172a;
		text-align: center;
	}

	.process-header {
		max-width: 44rem;
		margin: 0 auto 4rem;
	}

	.process-header h2 {
		margin: 0;
		font-size: clamp(2rem, 4vw, 3rem);
		font-weight: 800;
		letter-spacing: -0.04em;
	}

	.process-header p {
		margin: 0.75rem 0 0;
		color: #64748b;
		font-size: 1.05rem;
	}

	.steps {
		max-width: 72rem;
		margin: 0 auto;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 3rem;
	}

	.step {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.icon-box {
		width: 4rem;
		height: 4rem;
		margin-bottom: 1.5rem;
		border: 1px solid rgba(15, 23, 42, 0.1);
		border-radius: 0.75rem;
		display: grid;
		place-items: center;
		background: #ffffff;
		box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
	}

	.icon-box :global(svg) {
		width: 1.75rem;
		height: 1.75rem;
		color: #2563eb;
	}

	.step h3 {
		margin: 0;
		font-size: 1.2rem;
		font-weight: 800;
		letter-spacing: -0.03em;
	}

	.step p {
		max-width: 17rem;
		margin: 0.85rem 0 0;
		color: #64748b;
		font-size: 0.9rem;
		line-height: 1.55;
	}

	@media (max-width: 800px) {
		.process-section {
			padding: 4.5rem 1.25rem;
		}

		.steps {
			grid-template-columns: 1fr;
			gap: 3.5rem;
		}
	}
</style>
