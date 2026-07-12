<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import { getMaterialPalette } from "$lib/materialColors";
	import ModelViewer from "$lib/ModelViewer.svelte";
	import Spinner from "$lib/Spinner.svelte";
	import InfoIcon from "~icons/ion/information-circle-outline";
	import {
		materialConfigToCatalog,
		type MaterialConfig,
		type MaterialDefinition,
		type MaterialId,
	} from "$lib/materials";
	import { getEffectiveVolumeMm3, unitScale } from "$lib/quotePricing";
	import {
		getQuoteManualReviewReason,
		MAX_INSTANT_QUOTE_QUANTITY,
		MAX_INSTANT_QUOTE_TOTAL,
	} from "$lib/quote/manualReview";
	import type { PageProps } from "./$types";

	type Unit = "mm" | "cm" | "in";
	type MaterialKey = MaterialId;

	type Dimensions = {
		x: number;
		y: number;
		z: number;
	};

	type ColorChoice = ReturnType<typeof getMaterialPalette>[number];

	type SlicePreviewResponse = {
		success: boolean;
		jobId?: number;
		status?: "slicing" | "quoted" | "needs_review";
		progressLabel?: string;
		errorMessage?: string | null;
		result?: {
			pricing?: {
				materialSubtotalPerPart: number;
				productionSubtotalPerPart: number;
				estimatedMaterialGramsPerPart: number | null;
				materialSubtotal: number;
				productionSubtotal: number;
				feesSubtotal: number;
				total: number;
				effectiveVolumeCm3: number;
				effectiveVolumeMm3: number;
			} | null;
		};
		error?: string;
	};

	const unitChoices: Array<{
		unit: Unit;
		title: string;
		description: string;
	}> = [
		{
			unit: "mm",
			title: "Millimeters",
			description: "",
		},
		{
			unit: "cm",
			title: "Centimeters",
			description: "",
		},
		{
			unit: "in",
			title: "Inches",
			description: "",
		},
	];

	const demoVolumeMm3 = 18420;
	let { data }: PageProps = $props();
	const materialConfig = $derived(data.materialConfig as MaterialConfig);
	const maxInstantQuoteDimensionMm = $derived(data.maxInstantQuoteDimensionMm);
	const materials = $derived(materialConfigToCatalog(materialConfig));
	let viewer: any = $state(null);
	let errorMessage = $state("");
	let isCreatingQuote = $state(false);

	let modelId = $state<string | null>(null);
	let modelOriginalFileName = $state<string | null>(null);
	let modelVolumeMm3 = $state<number | null>(null);
	let modelDimensions = $state<Dimensions | null>(null);
	let analysisPhase = $state<"analyzing" | "ready">("analyzing");
	let analysisTimer: ReturnType<typeof setTimeout> | null = null;
	let checkingQuoteAccess = $state(true);

	let showLargeModelModal = $state(false);
	let selectedUnit = $state<Unit | null>(null);
	let selectedMaterial = $state<MaterialKey>("pla");
	let selectedColor = $state<ColorChoice>({ label: "Default", hex: "#000000" });
	let activeStep = $state(0);
	let slicePreview = $state<SlicePreviewResponse | null>(null);
	let slicePreviewPhase = $state<"idle" | "preparing" | "quoted" | "needs_review" | "error">(
		"idle"
	);
	let slicePreviewMessage = $state("");
	let slicePreviewPollTimer: ReturnType<typeof setTimeout> | null = null;
	let latestSliceRequestKey = "";

	const materialList = $derived(Object.values(materials));
	const activeMaterial = $derived(materials[selectedMaterial] ?? materialList[0]);
	const activeColors = $derived(getMaterialPalette(activeMaterial));
	const pricingVolume = $derived(modelVolumeMm3 ?? demoVolumeMm3);
	const pricingUnit = $derived(selectedUnit ?? "mm");
	const quoteBreakdown = $derived.by(() => {
		const pricing = slicePreview?.result?.pricing;
		if (!pricing) {
			return null;
		}

		return {
			effectiveVolumeCm3: pricing.effectiveVolumeCm3,
			effectiveVolumeMm3: pricing.effectiveVolumeMm3,
			materialSubtotal: pricing.materialSubtotalPerPart,
			productionSubtotal: pricing.productionSubtotalPerPart,
			feesSubtotal: pricing.feesSubtotal,
			total: pricing.total,
		};
	});
	const hasSlicePricing = $derived(Boolean(slicePreview?.result?.pricing && quoteBreakdown));
	const isOversizeManualQuote = $derived(selectedUnit ? unitTooLarge(selectedUnit) : false);
	const manualReviewDecision = $derived(
		getQuoteManualReviewReason({
			notes: null,
			quantity: 1,
			total: quoteBreakdown?.total ?? 0,
			isManual: isOversizeManualQuote,
		})
	);
	const isManualQuote = $derived(Boolean(manualReviewDecision));
	const requiresManualReview = $derived(
		isManualQuote || slicePreviewPhase === "needs_review" || slicePreviewPhase === "error"
	);
	const quoteTotal = $derived(quoteBreakdown?.total ?? null);
	const estimatedMaterialGrams = $derived(
		slicePreview?.result?.pricing?.estimatedMaterialGramsPerPart != null
			? slicePreview.result.pricing.estimatedMaterialGramsPerPart
			: null
	);
	const hasRealModel = $derived(Boolean(modelId));
	const selectedColorHex = $derived(parseInt(selectedColor.hex.slice(1), 16));

	$effect(() => {
		if (!materialList.some((material) => material.id === selectedMaterial)) {
			selectedMaterial = materialList[0]?.id ?? "pla";
			return;
		}

		if (!activeColors.some((color) => color.hex === selectedColor.hex)) {
			selectedColor = activeColors[0] ?? { label: "Default", hex: "#000000" };
		}
	});

	function closeLargeModelModal() {
		showLargeModelModal = false;
	}

	function handleLargeModelModalKeydown(event: KeyboardEvent) {
		if (event.key === "Escape") {
			closeLargeModelModal();
		}
	}

	const stepMeta = [
		{
			key: "unit",
			title: "Unit",
			description: "",
		},
		{
			key: "material",
			title: "Material",
			description: "",
		},
		{
			key: "quote",
			title: "Quote",
			description: "Review your quote, choose quantity, and confirm the estimate.",
		},
	] as const;

	function redirectToUpload() {
		sessionStorage.removeItem("quoteFormData");
		void goto(resolve("/#file-upload"), { replaceState: true });
	}

	onMount(() => {
		const flowState = page.state.quoteFlow;

		if (flowState?.source !== "upload" || !flowState.modelId) {
			redirectToUpload();
			return;
		}

		const stored = sessionStorage.getItem("quoteFormData");

		if (stored) {
			try {
				const parsed = JSON.parse(stored) as {
					modelId?: string | null;
					originalFileName?: string | null;
					modelVolume?: number | null;
					modelInfo?: {
						sizeX?: number;
						sizeY?: number;
						sizeZ?: number;
						volume?: number;
					} | null;
				};

				modelId = parsed.modelId ?? null;
				modelOriginalFileName = parsed.originalFileName?.trim() || null;
				modelVolumeMm3 = parsed.modelVolume ?? null;
				if (parsed.modelInfo?.sizeX && parsed.modelInfo?.sizeY && parsed.modelInfo?.sizeZ) {
					modelDimensions = {
						x: parsed.modelInfo.sizeX,
						y: parsed.modelInfo.sizeY,
						z: parsed.modelInfo.sizeZ,
					};
				}
				if (parsed.modelInfo?.volume) {
					modelVolumeMm3 = parsed.modelInfo.volume;
				}
			} catch (error) {
				console.error("Unable to load quote form data", error);
			}
		}

		if (!modelId || modelId !== flowState.modelId) {
			redirectToUpload();
			return;
		}

		checkingQuoteAccess = false;

		analysisTimer = setTimeout(() => {
			analysisPhase = "ready";
		}, 500);

		return () => {
			clearSlicePreviewPoll();
			if (analysisTimer) clearTimeout(analysisTimer);
		};
	});

	$effect(() => {
		if (viewer && typeof viewer.applyPrintingMaterial === "function") {
			viewer.applyPrintingMaterial(selectedMaterial, selectedColorHex);
		}
	});

	function toCurrency(value: number) {
		return new Intl.NumberFormat("en-US", {
			style: "currency",
			currency: "USD",
			maximumFractionDigits: 2,
		}).format(value);
	}

	function formatMaterialEstimate(grams: number | null | undefined) {
		if (grams == null) {
			return "Material estimate pending";
		}

		return `Approx. ${Math.round(grams)}g material`;
	}

	function unitSummary(unit: Unit | null) {
		if (!unit) {
			return "Not selected";
		}

		return unitChoices.find((choice) => choice.unit === unit)?.title ?? unit;
	}

	function modelDimensionsSummary(unit: Unit | null) {
		if (!unit || !modelDimensions) {
			return "Preview unavailable";
		}

		return unitPreview(unit).dimensions;
	}

	function modelVolumeSummary(unit: Unit | null) {
		if (!unit || modelVolumeMm3 == null) {
			return "Preview unavailable";
		}

		const effectiveVolumeMm3 = getEffectiveVolumeMm3(modelVolumeMm3, unit);
		return `${Math.round(effectiveVolumeMm3).toLocaleString()} mm³`;
	}

	function goToStep(step: number) {
		activeStep = step;

		if (typeof window !== "undefined") {
			window.scrollTo({ top: 0, behavior: "smooth" });
		}
	}

	function unitPreview(unit: Unit) {
		if (!modelDimensions) {
			return {
				dimensions: "Preview unavailable",
			};
		}

		const dims = [modelDimensions.x, modelDimensions.y, modelDimensions.z];
		const numberFormatter = new Intl.NumberFormat("en-US", {
			minimumFractionDigits: 1,
			maximumFractionDigits: 1,
		});

		return {
			dimensions: `${dims.map((value) => numberFormatter.format(value)).join(" × ")} ${unit}`,
		};
	}

	function physicalDimensionsMm(unit: Unit) {
		if (!modelDimensions) {
			return null;
		}

		const scale = unitScale(unit);
		return [modelDimensions.x, modelDimensions.y, modelDimensions.z].map((value) => value * scale);
	}

	function unitTooLarge(unit: Unit) {
		const dimensionsMm = physicalDimensionsMm(unit);

		return Boolean(dimensionsMm?.some((value) => value > maxInstantQuoteDimensionMm));
	}

	function unitLimitMessage(unit: Unit) {
		const dimensionsMm = physicalDimensionsMm(unit);

		if (!dimensionsMm) {
			return "";
		}

		const largestDimensionMm = Math.max(...dimensionsMm);
		const numberFormatter = new Intl.NumberFormat("en-US", {
			maximumFractionDigits: 0,
		});

		return `Too large for instant quote (${numberFormatter.format(largestDimensionMm)} mm max side)`;
	}

	function manualReviewReason() {
		if (manualReviewDecision === "customer_notes") {
			return "Quotes with customer notes are reviewed manually by our team before pricing is finalized.";
		}

		if (manualReviewDecision === "quantity_limit") {
			return `Orders over ${MAX_INSTANT_QUOTE_QUANTITY} parts are reviewed manually by our team.`;
		}

		if (manualReviewDecision === "price_limit") {
			return `Quotes over ${toCurrency(MAX_INSTANT_QUOTE_TOTAL)} are reviewed manually by our team.`;
		}

		if (isOversizeManualQuote) {
			return "This model exceeds instant pricing limits. Our team will review your request.";
		}

		return "This configuration will be reviewed manually by our team.";
	}

	function proceedFromUnit() {
		if (!selectedUnit) {
			errorMessage = "Choose a unit before moving on.";
			return;
		}

		errorMessage = "";
		goToStep(1);
	}

	function proceedFromMaterial() {
		errorMessage = "";
		goToStep(2);
		void startSlicePreview();
	}

	async function persistQuoteAndOpen(options?: {
		isManual?: boolean;
		manualStatusMessage?: string | null;
	}) {
		if (!hasRealModel || !modelId || !selectedUnit || isCreatingQuote) {
			errorMessage = "Connect a model first so we can create a real quote.";
			return;
		}

		isCreatingQuote = true;
		errorMessage = "";

		try {
			const response = await fetch("/api/quotes", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					modelId,
					unit: selectedUnit,
					material: selectedMaterial,
					finish: selectedColor.label,
					notes: null,
					quantity: 1,
					isManual: options?.isManual ?? requiresManualReview,
					manualStatusMessage: options?.manualStatusMessage ?? null,
				}),
			});

			const data = await response.json();

			if (!response.ok || !data.success) {
				throw new Error(data.error || "Failed to create quote");
			}

			await goto(`/quotes/${data.quoteId}`, { replaceState: true });
		} catch (error) {
			console.error(error);
			errorMessage = "We could not create the quote just yet. Please try again.";
		} finally {
			isCreatingQuote = false;
		}
	}

	async function startSlicePreview() {
		if (!modelId || !selectedUnit) {
			return;
		}

		clearSlicePreviewPoll();
		if (isManualQuote) {
			slicePreview = null;
			slicePreviewPhase = "needs_review";
			slicePreviewMessage = manualReviewReason();
			void persistQuoteAndOpen({
				isManual: true,
				manualStatusMessage: manualReviewReason(),
			});
			return;
		}

		const requestKey = `${modelId}:${selectedUnit}:${selectedMaterial}:100`;
		latestSliceRequestKey = requestKey;
		slicePreviewPhase = "preparing";
		slicePreviewMessage = "Preparing your quote";
		slicePreview = null;

		try {
			const response = await fetch(`/api/models/${modelId}/slice-preview`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					unit: selectedUnit,
					material: selectedMaterial,
					infill: 100,
				}),
			});
			const data = (await response.json()) as SlicePreviewResponse;

			if (latestSliceRequestKey !== requestKey) {
				return;
			}

			if (!response.ok || !data.success) {
				throw new Error(data.error ?? "Unable to prepare quote.");
			}

			applySlicePreviewResponse(data);
			if (data.status !== "quoted" && data.status !== "needs_review") {
				if (!data.jobId) {
					throw new Error("Quote preview is missing a job id.");
				}
				scheduleSlicePreviewPoll(requestKey, data.jobId);
			}
		} catch (error) {
			if (latestSliceRequestKey !== requestKey) {
				return;
			}

			slicePreviewPhase = "error";
			slicePreviewMessage =
				error instanceof Error ? error.message : "We could not prepare an instant quote.";
		}
	}

	async function pollSlicePreview(requestKey: string, jobId: number) {
		if (!modelId || !selectedUnit || latestSliceRequestKey !== requestKey) {
			return;
		}

		try {
			const params = new URLSearchParams({ jobId: String(jobId) });
			const response = await fetch(`/api/models/${modelId}/slice-preview?${params.toString()}`);
			const data = (await response.json()) as SlicePreviewResponse;

			if (latestSliceRequestKey !== requestKey) {
				return;
			}

			if (!response.ok || !data.success) {
				throw new Error(data.error ?? "Unable to prepare quote.");
			}

			applySlicePreviewResponse(data);
			if (data.status !== "quoted" && data.status !== "needs_review") {
				if (!data.jobId) {
					throw new Error("Quote preview is missing a job id.");
				}
				scheduleSlicePreviewPoll(requestKey, data.jobId);
			}
		} catch (error) {
			if (latestSliceRequestKey !== requestKey) {
				return;
			}

			slicePreviewPhase = "error";
			slicePreviewMessage =
				error instanceof Error ? error.message : "We could not prepare an instant quote.";
		}
	}

	function applySlicePreviewResponse(data: SlicePreviewResponse) {
		slicePreview = data;
		if (data.status === "quoted") {
			slicePreviewPhase = "quoted";
			slicePreviewMessage = "Opening your quote";
			void persistQuoteAndOpen();
		} else if (data.status === "needs_review") {
			slicePreviewPhase = "needs_review";
			slicePreviewMessage =
				data.errorMessage ??
				"This configuration needs manual review before we can finalize pricing.";
			void persistQuoteAndOpen({
				isManual: true,
				manualStatusMessage: data.errorMessage ?? slicePreviewMessage,
			});
		} else {
			slicePreviewPhase = "preparing";
			slicePreviewMessage = data.progressLabel ?? "Preparing your quote";
		}
	}

	function scheduleSlicePreviewPoll(requestKey: string, jobId: number) {
		clearSlicePreviewPoll();
		slicePreviewPollTimer = setTimeout(() => {
			void pollSlicePreview(requestKey, jobId);
		}, 1_500);
	}

	function clearSlicePreviewPoll() {
		if (slicePreviewPollTimer) {
			clearTimeout(slicePreviewPollTimer);
			slicePreviewPollTimer = null;
		}
	}
</script>

<svelte:head>
	<title>New Quote | Protomass 3D</title>
</svelte:head>

{#if !checkingQuoteAccess}
	<section class="page full-bleed">
		<div class="shell">
			{#if analysisPhase === "analyzing"}
				<div class="analysis-screen">
					<div class="analysis-badge">
						<Spinner size={22} fill="#2563eb" />
					</div>
					<p class="analysis-kicker">Analyzing model</p>
				</div>
			{:else}
				<div class="progress-strip" aria-label="Quote progress">
					{#each stepMeta as step, index}
						<button
							class:complete={activeStep > index}
							class:current={activeStep === index}
							class="progress-step"
							onclick={() => {
								if (index === 0 || (index === 1 && selectedUnit) || index <= activeStep) {
									goToStep(index);
								}
							}}
						>
							<span class="progress-index">{index + 1}</span>
							<span>{step.title}</span>
						</button>
					{/each}
				</div>

				<div class="layout">
					<aside class="preview-card">
						<div class="preview-top">
							<div>
								<p class="preview-kicker">Model preview</p>
								<!-- <h2>Keep the model visible while you quote</h2> -->
							</div>
							<!-- {#if hasRealModel}
							<span class="pill good">Loaded</span>
						{:else}
							<span class="pill neutral">Blank for now</span>
						{/if} -->
						</div>

						<div class="viewer-wrap">
							<ModelViewer bind:this={viewer} model={modelId} />
						</div>

						<!-- {#if isManualQuote}
							<div class="manual-notice">
								<strong>Manual Quote Mode</strong>
								<p>{manualReviewReason()}</p>
							</div>
						{/if} -->
					</aside>

					<div class="content">
						<div class="panel">
							{#if activeStep < 3}
								{#if errorMessage}
									<div class="alert">{errorMessage}</div>
								{/if}

								{#if activeStep === 0}
									<div class="section-head">
										<div>
											<h3>Choose your unit</h3>
										</div>
									</div>

									<div class="unit-status">
										<span class="status-hint">
											<InfoIcon />
											Choose the unit your model was designed in.
										</span>
									</div>

									<div class="unit-grid">
										{#each unitChoices as option}
											{@const preview = unitPreview(option.unit)}
											{@const isTooLarge = unitTooLarge(option.unit)}
											<button
												class:active={selectedUnit === option.unit}
												class="choice-card"
												class:is-too-large={isTooLarge}
												onclick={() => {
													selectedUnit = option.unit;
													errorMessage = "";
													if (isTooLarge) {
														showLargeModelModal = true;
													}
												}}
											>
												<div class="choice-top">
													<strong>{option.title}</strong>
													<span>{option.unit}</span>
												</div>
												<div class="unit-preview">
													<span>{preview.dimensions}</span>
													{#if isTooLarge}
														<span class="unit-warning">{unitLimitMessage(option.unit)}</span>
													{/if}
												</div>
												{#if option.description}
													<p>{option.description}</p>
												{/if}
											</button>
										{/each}
									</div>

									<div class="actions">
										<button class="primary" onclick={proceedFromUnit} disabled={!selectedUnit}>
											Continue
										</button>
									</div>
								{:else if activeStep === 1}
									<div class="section-head">
										<div>
											<h3>Choose a material</h3>
										</div>
										<p class="section-copy">{stepMeta[1].description}</p>
									</div>

									<div class="choice-grid">
										{#each materialList as material}
											<button
												class:active={selectedMaterial === material.id}
												class="choice-card material-card"
												onclick={() => {
													selectedMaterial = material.id;
													selectedColor = getMaterialPalette(material)[0];
													errorMessage = "";
												}}
											>
												<div class="choice-top">
													<strong>{material.title}</strong>
												</div>
												<p>{material.description}</p>
												<div class="tag-row">
													{#each material.extra.tags as tag}
														<span>{tag}</span>
													{/each}
												</div>
											</button>
										{/each}
									</div>

									<div class="option-block">
										<div class="block-head">
											<div>
												<!-- <p class="section-kicker">Colour</p> -->
												<h4>Choose a finish</h4>
											</div>
											<!-- <p>Colours are part of the presentation and stay visible in the model preview.</p> -->
										</div>

										<div class="swatch-grid">
											{#each activeColors as color}
												<button
													class:active={selectedColor.hex === color.hex}
													class="swatch"
													style={`--swatch: ${color.hex};`}
													aria-label={color.label}
													onclick={() => {
														selectedColor = color;
													}}
												>
													<span class="swatch-check" aria-hidden="true">✓</span>
													<span class="sr-only">{color.label}</span>
												</button>
											{/each}
										</div>
									</div>

									<div class="actions split">
										<button class="secondary" onclick={() => goToStep(0)}>Back</button>
										<button class="primary" onclick={proceedFromMaterial}>Continue</button>
									</div>
								{:else}
									<div class="section-head">
										<div>
											<h3>Summary</h3>
										</div>
										<p class="section-copy">{stepMeta[2].description}</p>
									</div>

									{#if !requiresManualReview && !hasSlicePricing}
										<div class="quote-prep">
											<div class="analysis-badge">
												<Spinner size={22} fill="#2563eb" />
											</div>
											<h4>{slicePreviewMessage || "Preparing your quote"}</h4>
											<p>
												We're checking the print setup and refining the estimate for this
												configuration.
											</p>
										</div>
									{:else}
										<div class="review-hero">
											<div class="review-config">
												<span>Configuration</span>
												<strong>{modelOriginalFileName ?? activeMaterial.title}</strong>
												<p>{activeMaterial.title} · {selectedColor.label}</p>
												<p>{modelVolumeSummary(selectedUnit)}</p>
												<p>{modelDimensionsSummary(selectedUnit)}</p>
											</div>
										</div>

										<div class="review-list">
											<div class="review-row total">
												<span>{requiresManualReview ? "Manual Review" : "Estimate Ready"}</span>
												<strong>{requiresManualReview ? "TBD" : toCurrency(quoteTotal ?? 0)}</strong
												>
											</div>
										</div>

										<div class="quote-prep">
											<div class="analysis-badge">
												<Spinner size={22} fill="#2563eb" />
											</div>
											<h4>{slicePreviewMessage || "Opening your quote"}</h4>
											<p>We&apos;re saving this estimate and opening its shareable quote page.</p>
										</div>

										<div class="actions split">
											<button
												class="secondary"
												onclick={() => goToStep(1)}
												disabled={isCreatingQuote}
											>
												Back
											</button>
											<button
												class="primary"
												onclick={() =>
													persistQuoteAndOpen({
														isManual: requiresManualReview,
														manualStatusMessage: requiresManualReview
															? slicePreviewMessage || manualReviewReason()
															: null,
													})}
												disabled={isCreatingQuote}
											>
												{isCreatingQuote
													? "Opening quote..."
													: errorMessage
														? "Try again"
														: "Open quote"}
											</button>
										</div>
									{/if}
								{/if}
							{/if}
						</div>
					</div>
				</div>
			{/if}
		</div>
	</section>
{/if}

{#if showLargeModelModal}
	<div
		class="modal-backdrop"
		onclick={closeLargeModelModal}
		onkeydown={handleLargeModelModalKeydown}
		role="presentation"
		tabindex="-1"
	>
		<div
			class="modal"
			onclick={(e) => e.stopPropagation()}
			role="dialog"
			aria-modal="true"
			aria-labelledby="modal-title"
			onkeydown={handleLargeModelModalKeydown}
			tabindex="-1"
		>
			<div class="modal-content">
				<h3 id="modal-title">Model is too large</h3>
				<p>
					This model exceeds the size limits for an instant quote (max {maxInstantQuoteDimensionMm}mm).
					You can proceed with a <strong>manual quote</strong> where our team will review the production
					requirements and provide a custom price.
				</p>
				<div class="modal-actions">
					<button class="secondary" onclick={closeLargeModelModal}> Back to units </button>
					<button
						class="primary"
						onclick={() => {
							showLargeModelModal = false;
							goToStep(1);
						}}
					>
						Proceed with manual quote
					</button>
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.page {
		width: 100%;
		padding: 4rem 1.5rem 5rem;
		background:
			radial-gradient(circle at top left, rgba(37, 99, 235, 0.1), transparent 28rem),
			radial-gradient(circle at 85% 10%, rgba(14, 165, 233, 0.08), transparent 18rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		color: #0f172a;
	}

	:global(body:has(.analysis-screen) .site-header),
	:global(body:has(.analysis-screen) .footer) {
		display: none;
	}

	:global(html:has(.analysis-screen)),
	:global(body:has(.analysis-screen)) {
		height: 100%;
		overflow: hidden;
		overscroll-behavior: none;
	}

	.shell {
		max-width: 80rem;
		margin: 0 auto;
	}

	.preview-kicker {
		margin: 0 0 0.6rem;
		color: #2563eb;
		font-size: 0.74rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(20rem, 0.95fr) minmax(0, 1.25fr);
		gap: 1.25rem;
		align-items: start;
	}

	.analysis-screen {
		min-height: calc(100vh - 8rem);
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		padding: 2rem 0;
		text-align: center;
	}

	.analysis-badge {
		width: 3rem;
		height: 3rem;
		border-radius: 999px;
		display: grid;
		place-items: center;
		background: #eff6ff;
		box-shadow: 0 12px 28px rgba(37, 99, 235, 0.1);
	}

	.analysis-kicker {
		margin: 0;
		color: #2563eb;
		font-size: 0.75rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		line-height: 1;
	}

	.preview-card,
	.panel {
		border: 1px solid #dbeafe;
		border-radius: 1.5rem;
		background: rgba(255, 255, 255, 0.94);
		box-shadow: 0 24px 60px rgba(15, 23, 42, 0.1);
	}

	.preview-card {
		position: sticky;
		top: 1.25rem;
		padding: 1rem;
	}

	.preview-top {
		display: flex;
		align-items: start;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.viewer-wrap {
		overflow: hidden;
		border-radius: 1.2rem;
		/* border: 1px solid #e2e8f0; */
		/* background: linear-gradient(180deg, #f8fafc 0%, #eef6ff 100%); */
	}

	.content {
		display: grid;
		gap: 1rem;
	}

	.progress-strip {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem;
		margin-bottom: 1rem;
	}

	.progress-step {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.85rem 0.95rem;
		border-radius: 0.95rem;
		border: 1px solid #e2e8f0;
		background: #ffffff;
		font: inherit;
		text-align: left;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
		color: #64748b;
	}

	.progress-step.complete {
		border-color: #2563eb;
		background: #eff6ff;
		color: #1d4ed8;
	}

	.progress-step.current {
		border-color: #2563eb;
		background: #eff6ff;
		color: #1d4ed8;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
	}

	.progress-index {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #e2e8f0;
		color: #475569;
		font-size: 0.72rem;
		font-weight: 900;
		flex: 0 0 auto;
	}

	.progress-step.complete .progress-index {
		background: #2563eb;
		color: #ffffff;
	}

	.progress-step.current .progress-index {
		background: #2563eb;
		color: #ffffff;
	}

	.panel {
		padding: 1.25rem;
	}

	.section-head {
		margin-bottom: 1rem;
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: end;
	}

	.section-head h3 {
		margin: 0;
		font-size: 1.4rem;
		line-height: 1.15;
		letter-spacing: -0.04em;
	}

	.option-block h4 {
		margin: 0;
		font-size: 1.4rem;
		line-height: 1.15;
		letter-spacing: -0.04em;
	}

	.section-copy,
	.choice-card p {
		margin: 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.6;
	}

	.alert {
		margin-bottom: 1rem;
		padding: 0.9rem 1rem;
		border-radius: 1rem;
		background: #dbeafe;
		color: #1e3a8a;
		font-size: 0.92rem;
		font-weight: 650;
	}

	.unit-status {
		margin: 0.25rem 0 1rem;
		padding: 0.65rem 0.85rem;
		border-radius: 0.85rem;
		border: 1px solid #dbeafe;
		background: #eff6ff;
		color: #334155;
		font-size: 0.88rem;
		font-weight: 650;
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
	}

	.unit-status :global(svg) {
		flex: 0 0 auto;
	}

	.status-hint {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}

	.status-hint :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		color: #64748b;
		flex: 0 0 auto;
	}

	.unit-grid,
	.choice-grid,
	.swatch-grid {
		display: grid;
		gap: 0.75rem;
	}

	.unit-grid {
		grid-template-columns: repeat(3, minmax(0, 1fr));
		margin-top: 1rem;
	}

	.choice-grid {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: start;
	}

	.option-block {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid #e2e8f0;
	}

	.block-head {
		margin-bottom: 0.85rem;
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: end;
	}

	.choice-card,
	.swatch {
		padding: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		background: #ffffff;
		color: #0f172a;
		font: inherit;
		text-align: left;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
	}

	.choice-card {
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		justify-content: flex-start;
	}

	.choice-card:disabled {
		opacity: 0.52;
		cursor: not-allowed;
		filter: grayscale(0.25);
	}

	.choice-card.active {
		border-color: #2563eb;
		background: #eff6ff;
	}

	.choice-card.is-too-large.active {
		border-color: #b45309;
		background: #fffbeb;
	}

	.choice-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		width: 100%;
		gap: 0.75rem;
		margin-bottom: 0.45rem;
	}

	.choice-top span {
		margin-left: auto;
		display: flex;
		align-items: center;
		text-align: right;
		white-space: nowrap;
		color: #2563eb;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1;
	}

	.unit-preview {
		display: grid;
		gap: 0.12rem;
		margin: 0;
		color: #475569;
		font-size: 0.82rem;
		font-weight: 650;
		line-height: 1.35;
		letter-spacing: -0.01em;
	}

	.unit-preview span:last-child {
		color: inherit;
		font-weight: 700;
	}

	.unit-preview span.unit-warning {
		color: inherit;
		font-style: italic;
		font-weight: 700;
	}

	.tag-row {
		margin-top: 0.75rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.tag-row span {
		padding: 0.28rem 0.55rem;
		border-radius: 999px;
		background: #eff6ff;
		color: #1d4ed8;
		font-size: 0.75rem;
		font-weight: 700;
	}

	.material-card p {
		line-clamp: 2;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
		min-height: 2.6rem;
	}

	.swatch-grid {
		grid-template-columns: repeat(auto-fit, minmax(2.55rem, max-content));
		align-items: center;
		justify-content: start;
	}

	.swatch {
		width: 2.55rem;
		height: 2.55rem;
		padding: 0;
		border-radius: 0.6rem;
		background: var(--swatch);
		border: 2px solid rgba(15, 23, 42, 0.12);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.5);
		position: relative;
	}

	.swatch.active {
		border-color: #fb7185;
		border-width: 3px;
		box-shadow:
			0 0 0 3px rgba(251, 113, 133, 0.22),
			inset 0 0 0 1px rgba(255, 255, 255, 0.5);
	}

	.swatch-check {
		position: absolute;
		top: -0.34rem;
		right: -0.34rem;
		width: 1rem;
		height: 1rem;
		border-radius: 999px;
		background: #fb7185;
		color: #ffffff;
		font-size: 0.68rem;
		font-weight: 900;
		display: grid;
		place-items: center;
		box-shadow: 0 6px 12px rgba(251, 113, 133, 0.28);
		opacity: 0;
		transform: scale(0.85);
		transition:
			opacity 120ms ease,
			transform 120ms ease;
		pointer-events: none;
	}

	.swatch.active .swatch-check {
		opacity: 1;
		transform: scale(1);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	.review-hero {
		display: grid;
		grid-template-columns: minmax(0, 1.3fr) minmax(16rem, 0.7fr);
		gap: 1rem;
		padding: 1.1rem 0 1rem;
		border-top: 1px solid #e2e8f0;
	}

	.review-config {
		display: grid;
		gap: 0.3rem;
		align-content: start;
	}

	.review-config span,
	.review-row span {
		display: block;
		color: #64748b;
		font-size: 0.76rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.review-config strong {
		font-size: 1.5rem;
		line-height: 1.2;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.review-config p {
		margin: 0.2rem 0 0;
		color: #64748b;
		font-size: 0.95rem;
	}

	.quote-prep {
		padding: 2rem 1rem;
		display: grid;
		justify-items: center;
		text-align: center;
		gap: 0.8rem;
	}

	.quote-prep h4 {
		margin: 0;
		font-size: 1.4rem;
		letter-spacing: -0.03em;
	}

	.quote-prep p {
		margin: 0;
		max-width: 28rem;
		color: #64748b;
		line-height: 1.6;
	}

	.review-list {
		margin-top: 1rem;
		display: grid;
		gap: 0.5rem;
		padding-top: 1rem;
		border-top: 1px solid #e2e8f0;
	}

	.review-row {
		padding: 0.7rem 0;
		border-bottom: 1px solid #e2e8f0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		column-gap: 1rem;
		align-items: center;
	}

	.review-row:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}

	.review-row strong {
		display: block;
		font-size: 0.98rem;
	}

	.review-row.total {
		padding-top: 1rem;
		border-bottom: 0;
	}

	.review-row.total strong {
		font-size: 1.8rem;
		color: #2563eb;
	}

	.actions {
		margin-top: 1rem;
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
	}

	.actions.split {
		justify-content: space-between;
	}

	.primary,
	.secondary {
		height: 3.1rem;
		padding: 0 1.2rem;
		border-radius: 0.85rem;
		font: inherit;
		font-size: 0.95rem;
		font-weight: 850;
		cursor: pointer;
	}

	.primary {
		border: 0;
		background: #2563eb;
		color: #ffffff;
		box-shadow: 0 14px 28px rgba(37, 99, 235, 0.24);
	}

	.secondary {
		border: 1px solid #dbeafe;
		background: #ffffff;
		color: #0f172a;
	}

	button:disabled {
		opacity: 0.6;
		cursor: not-allowed;
		box-shadow: none;
	}

	.modal-backdrop {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background: rgba(15, 23, 42, 0.7);
		/* backdrop-filter: blur(4px); */
		display: grid;
		place-items: center;
		z-index: 1000;
		padding: 1.5rem;
	}

	.modal {
		background: #ffffff;
		border-radius: 1.5rem;
		width: 100%;
		max-width: 32rem;
		box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
		overflow: hidden;
	}

	.modal-content {
		padding: 2rem;
	}

	.modal-content h3 {
		margin: 0 0 1rem;
		font-size: 1.5rem;
		letter-spacing: -0.03em;
	}

	.modal-content p {
		margin: 0 0 1.5rem;
		color: #475569;
		line-height: 1.6;
	}

	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
	}

	@media (max-width: 980px) {
		.layout {
			grid-template-columns: 1fr;
		}

		.preview-card {
			position: static;
		}
	}

	@media (max-width: 720px) {
		.page {
			padding: 3.25rem 1.1rem 4rem;
		}

		.choice-grid,
		.unit-grid,
		.swatch-grid,
		.review-hero,
		.review-list {
			grid-template-columns: 1fr;
		}

		.section-head,
		.block-head {
			flex-direction: column;
			align-items: start;
		}

		.actions {
			flex-direction: column;
		}

		.actions.split {
			flex-direction: column-reverse;
		}

		.primary,
		.secondary {
			width: 100%;
		}
	}
</style>
