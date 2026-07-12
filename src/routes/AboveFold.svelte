<script lang="ts">
	import { onMount } from "svelte";
	import AlertModal from "$lib/AlertModal.svelte";
	import ArrowForwardIcon from "~icons/ion/arrow-forward-outline";
	import CheckmarkCircleIcon from "~icons/ion/checkmark-circle-outline";
	import { cacheModelFile } from "$lib/idb";
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import FileUpload from "./FileUpload.svelte";
	let showUploadErrorModal = false;
	let uploadErrorMessage = "";

	const highlights = ["Instant quotes", "Automatic print checks", "Production-ready materials"];

	function scrollToUpload() {
		document.getElementById("file-upload")?.scrollIntoView({
			behavior: "smooth",
			block: "center",
		});
	}

	onMount(() => {
		if (window.location.hash === "#file-upload") {
			requestAnimationFrame(scrollToUpload);
		}
	});
</script>

<section class="hero-section full-bleed">
	<div class="hero-glow"></div>

	<div class="hero-content">
		<p class="eyebrow">Custom 3D printing, simplified</p>

		<h1>Bring your ideas to life</h1>

		<p class="hero-copy">
			Upload your model and get an instant, production-ready quote in seconds. From prototypes to
			functional parts, we make 3D printing simple.
		</p>

		<div class="hero-actions">
			<button class="primary" type="button" onclick={scrollToUpload}>
				Upload Model
				<ArrowForwardIcon />
			</button>

			<a href={resolve("/contact")} class="secondary hero-link">Contact Us</a>
		</div>

		<div class="hero-highlights">
			{#each highlights as highlight (highlight)}
				<span>
					<CheckmarkCircleIcon />
					{highlight}
				</span>
			{/each}
		</div>

		<div id="file-upload" class="file-upload-anchor">
			<FileUpload
				resetAfterUpload={false}
				onUploadFinish={async ({ response, file }) => {
					if (!response?.success) {
						uploadErrorMessage = response?.error ?? "Unable to process file.";
						showUploadErrorModal = true;
						return;
					}

					try {
						if (response.modelId && response.contentHash) {
							await cacheModelFile({
								modelId: response.modelId,
								contentHash: response.contentHash,
								file,
								originalFileName: response.originalName ?? file.name,
							});
						}
					} catch {
						console.error("Unable to save file in IndexedDB");
					}

					sessionStorage.setItem(
						"quoteFormData",
						JSON.stringify({
							modelId: response.modelId,
							modelVolume: response.volume_mm3,
							modelInfo: response.modelInfo ?? null,
							originalFileName: response.originalName ?? file.name,
							unit: null,
							material: null,
						})
					);
					goto(resolve(`/quote`), {
						state: {
							quoteFlow: {
								source: "upload",
								modelId: response.modelId,
								uploadedAt: Date.now(),
							},
						},
					});
				}}
			/>
		</div>
	</div>
</section>

<AlertModal
	title="Upload issue"
	message={uploadErrorMessage}
	open={showUploadErrorModal}
	onClose={() => {
		showUploadErrorModal = false;
	}}
/>

<style>
	.hero-section {
		position: relative;
		overflow: hidden;
		width: 100%;
		padding: 5.5rem 1.5rem 4.5rem;
		/* background:
			radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.13), transparent 36rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%); */
		color: #0f172a;
	}

	.hero-glow {
		position: absolute;
		inset: auto 0 0;
		height: 13rem;
		/* background: linear-gradient(90deg, transparent, rgba(37, 99, 235, 0.08), transparent); */
		pointer-events: none;
	}

	.hero-content {
		position: relative;
		z-index: 1;
		max-width: 54rem;
		margin: 0 auto;
		text-align: center;
	}

	.eyebrow {
		margin: 0 0 0.85rem;
		color: #2563eb;
		font-size: 0.78rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		color: #08081f;
		font-size: clamp(3rem, 7vw, 5.6rem);
		line-height: 0.95;
		font-weight: 900;
		letter-spacing: -0.025em;
	}

	.hero-copy {
		max-width: 42rem;
		margin: 1.3rem auto 0;
		color: #475569;
		font-size: clamp(1rem, 2vw, 1.2rem);
		line-height: 1.75;
	}

	.hero-actions {
		margin-top: 1.8rem;
		display: flex;
		justify-content: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	button {
		height: 3.15rem;
		padding: 0 1.35rem;
		border-radius: 0.8rem;
		font: inherit;
		font-size: 0.95rem;
		font-weight: 850;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		cursor: pointer;
	}

	.hero-link {
		height: 3.15rem;
		padding: 0 1.35rem;
		border-radius: 0.8rem;
		font: inherit;
		font-size: 0.95rem;
		font-weight: 850;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		text-decoration: none;
	}

	.primary {
		border: 0;
		background: #2563eb;
		color: #ffffff;
		box-shadow: 0 14px 28px rgba(37, 99, 235, 0.28);
	}

	.secondary {
		border: 1px solid #e2e8f0;
		background: #ffffff;
		color: #0f172a;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
	}

	button :global(svg) {
		width: 1rem;
		height: 1rem;
	}

	.hero-highlights {
		margin-top: 1.5rem;
		display: flex;
		justify-content: center;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	.hero-highlights span {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.55rem 0.8rem;
		border: 1px solid #e2e8f0;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.75);
		color: #475569;
		font-size: 0.85rem;
		font-weight: 700;
	}

	.hero-highlights :global(svg) {
		width: 1rem;
		height: 1rem;
		color: #2563eb;
	}

	.file-upload-anchor {
		width: 100%;
		margin-top: 2rem;
		display: flex;
		justify-content: center;
		scroll-margin-top: 6rem;
	}

	.file-upload-anchor :global(.root) {
		width: min(100%, 46rem);
		margin-left: auto;
		margin-right: auto;
	}

	@media (max-width: 640px) {
		.hero-section {
			padding: 4rem 1.25rem 3.5rem;
		}

		.hero-actions {
			flex-direction: column;
		}

		button {
			width: 100%;
		}
	}
</style>
