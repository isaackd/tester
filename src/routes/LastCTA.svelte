<script lang="ts">
	import ArrowForwardIcon from "~icons/ion/arrow-forward-outline";

	function scrollToUpload() {
		document.getElementById("file-upload")?.scrollIntoView({
			behavior: "smooth",
			block: "center",
		});
	}
</script>

<section class="cta-section full-bleed">
	<div class="cta-container">
		<div class="cta-content">
			<p class="eyebrow">Get started</p>

			<h2>Upload your model and get an instant quote</h2>

			<p>
				No back-and-forth emails, no waiting. See pricing immediately and move your project forward
				today.
			</p>

			<div class="cta-actions">
				<button class="primary" type="button" onclick={scrollToUpload}>
					Start Your Print
					<ArrowForwardIcon />
				</button>

				<!-- <button class="secondary"> View Materials </button> -->
			</div>
		</div>
	</div>
</section>

<style>
	.cta-section {
		width: 100%;
		padding: 5rem 1.5rem;
		background: #ffffff;
	}

	.cta-container {
		max-width: 64rem;
		margin: 0 auto;
		padding: 3rem 2rem;
		border-radius: 1.75rem;
		background:
			radial-gradient(circle at 20% 20%, rgba(37, 99, 235, 0.08), transparent 40%),
			radial-gradient(circle at 80% 80%, rgba(59, 130, 246, 0.08), transparent 40%), #f8fafc;
		border: 1px solid #e2e8f0;
		box-shadow: 0 24px 60px rgba(15, 23, 42, 0.08);
		text-align: center;
	}

	.cta-content {
		max-width: 40rem;
		margin: 0 auto;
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
		font-size: clamp(2rem, 4vw, 2.6rem);
		line-height: 1.1;
		font-weight: 850;
		letter-spacing: -0.04em;
		color: #0f172a;
	}

	p {
		margin: 1rem 0 0;
		color: #64748b;
		font-size: 1rem;
		line-height: 1.7;
	}

	.cta-actions {
		margin-top: 1.75rem;
		display: flex;
		justify-content: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	button {
		height: 3.1rem;
		padding: 0 1.4rem;
		border-radius: 0.75rem;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 850;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		cursor: pointer;
	}

	.primary {
		border: 0;
		background: #2563eb;
		color: #ffffff;
		box-shadow: 0 12px 28px rgba(37, 99, 235, 0.3);
	}

	button :global(svg) {
		width: 1rem;
		height: 1rem;
	}

	@media (max-width: 560px) {
		.cta-section {
			padding: 4rem 1.25rem;
		}

		.cta-container {
			padding: 2.25rem 1.5rem;
		}

		.cta-actions {
			flex-direction: column;
		}

		button {
			width: 100%;
			justify-content: center;
		}
	}
</style>
