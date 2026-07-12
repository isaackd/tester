<script lang="ts">
	import CheckmarkCircleIcon from "~icons/ion/checkmark-circle-outline";
	import CubeIcon from "~icons/ion/cube-outline";
	import FlashIcon from "~icons/ion/flash-outline";
	import ShieldIcon from "~icons/ion/shield-checkmark-outline";

	const features = ["Volume-based pricing", "Free printability analysis on every upload"];

	const stats = [
		{ icon: FlashIcon, value: "Instant Quotes", label: "fixed quote" },
		{ icon: CubeIcon, value: "Detailed Analysis", label: "print analysis" },
		{ icon: ShieldIcon, value: "Secure Uploads", label: "CAD uploads" },
	];

	function scrollToUpload() {
		document.getElementById("file-upload")?.scrollIntoView({
			behavior: "smooth",
			block: "center",
		});
	}
</script>

<section class="pricing-section full-bleed">
	<div class="pricing-content">
		<div class="pricing-copy">
			<p class="eyebrow">Transparent Quoting</p>

			<h2>Instant Quote</h2>

			<p class="lead">
				We analyze your model&apos;s geometry and material usage to generate a fixed price
				instantly.
			</p>

			<div class="stats">
				{#each stats as stat}
					<div class="stat-card">
						<svelte:component this={stat.icon} />
						<strong>{stat.value}</strong>
						<!-- <span>{stat.label}</span> -->
					</div>
				{/each}
			</div>

			<ul>
				{#each features as feature}
					<li>
						<CheckmarkCircleIcon />
						<span>{feature}</span>
					</li>
				{/each}
			</ul>
		</div>

		<div class="pricing-card">
			<div class="field">
				<label for="material">Selected Material</label>
				<select id="material">
					<option>PLA - Black</option>
					<option>PETG - Gray</option>
					<option>ABS - White</option>
				</select>
			</div>

			<div class="field-grid">
				<div class="field">
					<label for="infill">Infill %</label>
					<div class="input-suffix">
						<input id="infill" value="80" readonly />
						<span>%</span>
					</div>
				</div>

				<div class="field">
					<label for="quantity">Quantity</label>
					<input id="quantity" value="1" readonly />
				</div>
			</div>

			<div class="estimate-row">
				<span>Estimated Total</span>
				<strong>$14.50</strong>
			</div>

			<button type="button" onclick={scrollToUpload}>Start Your Print</button>
		</div>
	</div>
</section>

<style>
	.pricing-section {
		width: 100%;
		padding: 6rem 1.5rem;
		background: #f8fafc;
		color: #0f172a;
	}

	.pricing-content {
		max-width: 72rem;
		margin: 0 auto;
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(20rem, 0.85fr);
		align-items: center;
		gap: 5rem;
	}

	.pricing-copy {
		max-width: 38rem;
	}

	.eyebrow {
		margin: 0 0 0.75rem;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	h2 {
		margin: 0;
		font-size: clamp(2rem, 4vw, 3rem);
		line-height: 1.05;
		font-weight: 850;
		letter-spacing: -0.05em;
	}

	.lead {
		margin: 1.25rem 0 0;
		color: #475569;
		font-size: 1rem;
		line-height: 1.7;
	}

	.stats {
		margin-top: 1.75rem;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.85rem;
	}

	.stat-card {
		padding: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		background: #ffffff;
		box-shadow: 0 12px 30px rgba(15, 23, 42, 0.06);
	}

	.stat-card :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		color: #2563eb;
	}

	.stat-card strong {
		display: block;
		margin-top: 0.65rem;
		font-size: 1rem;
		line-height: 1;
	}

	ul {
		margin: 1.75rem 0 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.8rem;
	}

	li {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		color: #0f172a;
		font-size: 0.92rem;
		font-weight: 600;
	}

	li :global(svg) {
		width: 1.1rem;
		height: 1.1rem;
		flex: 0 0 auto;
		color: #2563eb;
	}

	.pricing-card {
		/* width: 100%; */
		overflow: hidden;
		padding: 1.5rem;
		border: 1px solid #dbeafe;
		border-radius: 1.25rem;
		background: #ffffff;
		box-shadow:
			0 24px 60px rgba(15, 23, 42, 0.12),
			0 0 0 8px rgba(37, 99, 235, 0.04);
	}

	.field {
		display: grid;
		gap: 0.55rem;
		overflow: hidden;
	}

	label {
		color: #64748b;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	select,
	input {
		width: 100%;
		height: 3rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.65rem;
		background: #f8fafc;
		color: #0f172a;
		padding: 0 0.9rem;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 700;
		outline: none;
	}

	select:focus,
	input:focus {
		border-color: #2563eb;
		box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
	}

	.field-grid {
		margin-top: 1.25rem;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
	}

	.input-suffix {
		position: relative;
	}

	.input-suffix input {
		padding-right: 2rem;
	}

	.input-suffix span {
		position: absolute;
		top: 50%;
		right: 0.9rem;
		transform: translateY(-50%);
		color: #64748b;
		font-weight: 800;
	}

	.estimate-row {
		margin-top: 1.75rem;
		padding-top: 1.25rem;
		border-top: 1px solid #e2e8f0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.estimate-row span {
		color: #64748b;
		font-size: 0.9rem;
		font-weight: 800;
	}

	.estimate-row strong {
		color: #2563eb;
		font-size: 2rem;
		letter-spacing: -0.06em;
	}

	button {
		width: 100%;
		height: 3.1rem;
		margin-top: 1.25rem;
		border: 0;
		border-radius: 0.7rem;
		background: #2563eb;
		color: #ffffff;
		font: inherit;
		font-weight: 850;
		cursor: pointer;
		box-shadow: 0 12px 24px rgba(37, 99, 235, 0.25);
	}

	@media (max-width: 850px) {
		.pricing-section {
			padding: 4.5rem 1.25rem;
		}

		.pricing-content {
			grid-template-columns: 1fr;
			gap: 3rem;
		}

		.pricing-copy {
			max-width: none;
			text-align: center;
		}

		ul {
			max-width: 28rem;
			margin-inline: auto;
		}

		li {
			justify-content: center;
		}
	}

	@media (max-width: 560px) {
		.stats,
		.field-grid {
			grid-template-columns: 1fr;
		}

		.pricing-card {
			padding: 1.1rem;
		}
	}
</style>
