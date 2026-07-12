<script lang="ts">
	import type { MaterialConfig } from "$lib/materials";
	import type { PageProps } from "./$types";

	let { data, form }: PageProps = $props();

	type MaterialDraft = {
		id: string;
		title: string;
		shortTitle: string;
		description: string;
		bestFor: string;
		pricePerMm3: number;
		densityGramsPerCm3: number;
		extraTagsText: string;
		availableColorsJson: string;
		whenToChooseText: string;
	};

	function toMaterialDrafts(materialConfig: MaterialConfig): MaterialDraft[] {
		return materialConfig.map((material) => ({
			id: material.id,
			title: material.title,
			shortTitle: material.shortTitle,
			description: material.description,
			bestFor: material.bestFor,
			pricePerMm3: material.pricePerMm3,
			densityGramsPerCm3: material.densityGramsPerCm3,
			extraTagsText: material.extra.tags.join(", "),
			availableColorsJson: JSON.stringify(material.extra.availableColors, null, "\t"),
			whenToChooseText: material.extra.whenToChoose.join("\n"),
		}));
	}

	function createEmptyMaterial(): MaterialDraft {
		return {
			id: "",
			title: "",
			shortTitle: "",
			description: "",
			bestFor: "",
			pricePerMm3: 0,
			densityGramsPerCm3: 1,
			extraTagsText: "",
			availableColorsJson: "[]",
			whenToChooseText: "",
		};
	}

	function serializeMaterialDrafts(materials: MaterialDraft[]) {
		return JSON.stringify(
			materials.map((material) => ({
				id: material.id.trim(),
				title: material.title.trim(),
				shortTitle: material.shortTitle.trim(),
				description: material.description.trim(),
				bestFor: material.bestFor.trim(),
				pricePerMm3: Number(material.pricePerMm3),
				densityGramsPerCm3: Number(material.densityGramsPerCm3),
				extra: {
					tags: material.extraTagsText
						.split(",")
						.map((tag) => tag.trim())
						.filter(Boolean),
					availableColors: JSON.parse(material.availableColorsJson),
					whenToChoose: material.whenToChooseText
						.split("\n")
						.map((item) => item.trim())
						.filter(Boolean),
				},
			}))
		);
	}

	const materialConfigSource = $derived(form?.materialConfig ?? data.materialConfig);
	let materialDrafts = $state<MaterialDraft[]>([]);
	let lastMaterialConfigSourceKey = $state("");

	$effect(() => {
		const nextMaterialConfigSourceKey = JSON.stringify(materialConfigSource);
		if (nextMaterialConfigSourceKey === lastMaterialConfigSourceKey) {
			return;
		}

		materialDrafts = toMaterialDrafts(materialConfigSource);
		lastMaterialConfigSourceKey = nextMaterialConfigSourceKey;
	});
</script>

<svelte:head>
	<title>Configuration | Protomass Admin</title>
</svelte:head>

<section class="page full-bleed">
	<div class="shell">
		<header class="page-header">
			<div class="page-heading">
				<div>
					<!-- <p class="section-kicker">Admin Dashboard</p> -->
					<h1>Configuration</h1>
					<!-- <p class="status-summary">Manage quote pricing inputs used by automatic pricing.</p> -->
				</div>
				<div class="header-links">
					<a href="/admin" class="secondary-link">Back to Queue</a>
					<a href="/admin/storage" class="secondary-link">Storage Monitor</a>
				</div>
			</div>
		</header>

		<section class="pricing-card-panel">
			<div class="pricing-card-header">
				<div>
					<!-- <p class="section-kicker">Quote Pricing</p> -->
					<h2>Pricing</h2>
				</div>
			</div>

			<form method="POST" action="?/saveQuotePricing" class="pricing-form">
				<div class="pricing-grid">
					<label>
						<span>Material markup ($)</span>
						<small>Adds markup on top of calculated material cost for each part.</small>
						<input
							type="number"
							name="materialMarkup"
							step="0.0001"
							min="0"
							value={form?.quotePricingConfig?.materialMarkup ??
								data.quotePricingConfig.materialMarkup}
						/>
					</label>
					<label>
						<span>Setup fee ($)</span>
						<small>Flat fee added to each quote before payment processing fees.</small>
						<input
							type="number"
							name="setupFee"
							step="0.01"
							min="0"
							value={form?.quotePricingConfig?.setupFee ?? data.quotePricingConfig.setupFee}
						/>
					</label>
					<label>
						<span>Minimum order ($)</span>
						<small>Raises low-value quotes up to this minimum subtotal before payment fees.</small>
						<input
							type="number"
							name="minimumOrder"
							step="0.01"
							min="0"
							value={form?.quotePricingConfig?.minimumOrder ?? data.quotePricingConfig.minimumOrder}
						/>
					</label>
					<label>
						<span>Machine time rate per hour ($/hr)</span>
						<small>Hourly production rate applied to slicer-estimated print time.</small>
						<input
							type="number"
							name="machineTimeRatePerHour"
							step="0.01"
							min="0"
							value={form?.quotePricingConfig?.machineTimeRatePerHour ??
								data.quotePricingConfig.machineTimeRatePerHour}
						/>
					</label>
					<label>
						<span>Instant quote max dimension (mm)</span>
						<small>Models with any side above this size are routed to manual review.</small>
						<input
							type="number"
							name="maxInstantQuoteDimensionMm"
							step="1"
							min="1"
							value={form?.quotePricingConfig?.maxInstantQuoteDimensionMm ??
								data.quotePricingConfig.maxInstantQuoteDimensionMm}
						/>
					</label>
					<label>
						<span>Payment fee rate (%)</span>
						<small>Percent-based processing fee applied after setup and minimum adjustments.</small>
						<input
							type="number"
							name="paymentFeeRatePercent"
							step="0.01"
							min="0"
							value={form?.quotePricingConfig?.paymentFeeRatePercent ??
								data.quotePricingConfig.paymentFeeRatePercent}
						/>
					</label>
					<label>
						<span>Payment fee fixed ($)</span>
						<small>Flat processing amount added on top of the percentage-based payment fee.</small>
						<input
							type="number"
							name="paymentFeeFixed"
							step="0.01"
							min="0"
							value={form?.quotePricingConfig?.paymentFeeFixed ??
								data.quotePricingConfig.paymentFeeFixed}
						/>
					</label>
				</div>

				<div class="pricing-form-footer">
					<div class="pricing-form-message" aria-live="polite">
						{#if form?.section === "pricing" && form?.error}
							<p class="form-message error">{form.error}</p>
						{:else if form?.section === "pricing" && form?.success}
							<p class="form-message success">{form.message}</p>
						{/if}
					</div>
					<button type="submit" class="primary-button">Save Pricing</button>
				</div>
			</form>
		</section>

		<section class="pricing-card-panel shipping-card">
			<div class="pricing-card-header">
				<div>
					<h2>Materials</h2>
					<p class="panel-copy">
						Manage the material list shown in quoting and used for material pricing.
					</p>
				</div>
				<button
					type="button"
					class="secondary-button"
					onclick={() => {
						materialDrafts = [...materialDrafts, createEmptyMaterial()];
					}}
				>
					Add New Material
				</button>
			</div>

			<form method="POST" action="?/saveMaterialConfig" class="pricing-form">
				<input type="hidden" name="materialsJson" value={serializeMaterialDrafts(materialDrafts)} />

				<div class="materials-stack">
					{#each materialDrafts as material, index}
						<div class="material-editor">
							<div class="material-editor-header">
								<div>
									<h3>{material.title || material.shortTitle || `Material ${index + 1}`}</h3>
									<p>Material ID: {material.id || "new_material"}</p>
								</div>
								<button
									type="button"
									class="delete-button"
									disabled={materialDrafts.length === 1}
									onclick={() => {
										materialDrafts = materialDrafts.filter((_, draftIndex) => draftIndex !== index);
									}}
								>
									Delete Material
								</button>
							</div>

							<div class="pricing-grid">
								<label>
									<span>ID</span>
									<small>Lowercase letters, numbers, and underscores only.</small>
									<input type="text" bind:value={material.id} autocomplete="off" />
								</label>
								<label>
									<span>Title</span>
									<small>Full customer-facing material name.</small>
									<input type="text" bind:value={material.title} />
								</label>
								<label>
									<span>Short title</span>
									<small>Compact label for cards and summaries.</small>
									<input type="text" bind:value={material.shortTitle} />
								</label>
								<label class="wide-field">
									<span>Description</span>
									<small>Short summary shown during material selection.</small>
									<textarea rows="3" bind:value={material.description}></textarea>
								</label>
								<label class="wide-field">
									<span>Extra Tags</span>
									<small>Comma-separated tags stored in `extra.tags`.</small>
									<input
										type="text"
										bind:value={material.extraTagsText}
										placeholder="Durable, Outdoor, UV stable"
									/>
								</label>
								<label class="wide-field">
									<span>Best for</span>
									<small>Short use-case summary.</small>
									<input type="text" bind:value={material.bestFor} />
								</label>
								<label class="wide-field">
									<span>Available colors JSON</span>
									<small>Stored in `extra.availableColors` as an array of color objects.</small>
									<textarea rows="6" bind:value={material.availableColorsJson}></textarea>
								</label>
								<label class="wide-field">
									<span>When to choose</span>
									<small>One line per reason. Stored in `extra.whenToChoose`.</small>
									<textarea rows="5" bind:value={material.whenToChooseText}></textarea>
								</label>
								<label>
									<span>Price per mm3 ($)</span>
									<small>Raw material pricing input used in quote calculations.</small>
									<input type="number" step="0.0000001" min="0" bind:value={material.pricePerMm3} />
								</label>
								<label>
									<span>Density (g/cm3)</span>
									<small>Used to convert volume pricing into gram-based slice pricing.</small>
									<input
										type="number"
										step="0.0001"
										min="0.0001"
										bind:value={material.densityGramsPerCm3}
									/>
								</label>
							</div>
						</div>
					{/each}
				</div>

				<div class="pricing-form-footer">
					<div class="pricing-form-message" aria-live="polite">
						{#if form?.section === "materials" && form?.error}
							<p class="form-message error">{form.error}</p>
						{:else if form?.section === "materials" && form?.success}
							<p class="form-message success">{form.message}</p>
						{/if}
					</div>
					<button type="submit" class="primary-button">Save Materials</button>
				</div>
			</form>
		</section>

		<section class="pricing-card-panel shipping-card">
			<div class="pricing-card-header">
				<div>
					<!-- <p class="section-kicker">Shipping</p> -->
					<h2>Shipping</h2>
				</div>
			</div>

			<form method="POST" action="?/savePackingConfig" class="pricing-form">
				<div class="pricing-grid">
					<label>
						<span>Item padding (mm)</span>
						<small>Adds protective buffer around each packed item on every side.</small>
						<input
							type="number"
							name="paddingMm"
							step="0.01"
							min="0"
							value={form?.packingConfig?.itemProtection?.paddingMm ??
								data.packingConfig.itemProtection.paddingMm}
						/>
					</label>
					<label>
						<span>Between items spacing (mm)</span>
						<small>Extra gap reserved between packed items inside the box.</small>
						<input
							type="number"
							name="betweenItemsMm"
							step="0.01"
							min="0"
							value={form?.packingConfig?.itemProtection?.betweenItemsMm ??
								data.packingConfig.itemProtection.betweenItemsMm}
						/>
					</label>
					<label>
						<span>Box wall clearance (mm)</span>
						<small>Reserved space between packed items and the box side walls.</small>
						<input
							type="number"
							name="wallClearanceMm"
							step="0.01"
							min="0"
							value={form?.packingConfig?.boxProtection?.wallClearanceMm ??
								data.packingConfig.boxProtection.wallClearanceMm}
						/>
					</label>
					<label>
						<span>Top / bottom clearance (mm)</span>
						<small>Reserved space above and below the packed contents in the box.</small>
						<input
							type="number"
							name="topBottomClearanceMm"
							step="0.01"
							min="0"
							value={form?.packingConfig?.boxProtection?.topBottomClearanceMm ??
								data.packingConfig.boxProtection.topBottomClearanceMm}
						/>
					</label>
					<label>
						<span>Base packing weight (g)</span>
						<small>Starting packaging weight added before any void-fill estimate.</small>
						<input
							type="number"
							name="baseWeightGrams"
							step="0.01"
							min="0"
							value={form?.packingConfig?.packingMaterial?.baseWeightGrams ??
								data.packingConfig.packingMaterial.baseWeightGrams}
						/>
					</label>
					<label>
						<span>Minimum packing weight (g)</span>
						<small>Lowest packaging material weight we will ever assume for a shipment.</small>
						<input
							type="number"
							name="minimumWeightGrams"
							step="0.01"
							min="0"
							value={form?.packingConfig?.packingMaterial?.minimumWeightGrams ??
								data.packingConfig.packingMaterial.minimumWeightGrams}
						/>
					</label>
					<label class="field">
						<span>Void fill density (g/L)</span>
						<small>Estimated fill material weight added per liter of unused box volume.</small>
						<input
							type="number"
							name="voidFillDensityGramsPerLiter"
							step="0.01"
							min="0"
							value={form?.packingConfig?.packingMaterial?.voidFillDensityGramsPerLiter ??
								data.packingConfig.packingMaterial.voidFillDensityGramsPerLiter}
						/>
					</label>
					<label class="wide-field">
						<span>Shipping boxes JSON</span>
						<small
							>Defines the available box sizes and max weights used for packing selection.</small
						>
						<textarea name="boxesJson" rows="14"
							>{form?.packingConfig?.boxesJson ?? data.packingConfig.boxesJson}</textarea
						>
					</label>
				</div>

				<div class="pricing-form-footer">
					<div class="pricing-form-message" aria-live="polite">
						{#if form?.section === "shipping" && form?.error}
							<p class="form-message error">{form.error}</p>
						{:else if form?.section === "shipping" && form?.success}
							<p class="form-message success">{form.message}</p>
						{/if}
					</div>
					<button type="submit" class="primary-button">Save Shipping Config</button>
				</div>
			</form>
		</section>
	</div>
</section>

<style>
	.page {
		width: 100%;
		padding: 4rem 1.5rem 6rem;
		background:
			radial-gradient(circle at top left, rgba(37, 99, 235, 0.08), transparent 40rem),
			radial-gradient(circle at 85% 10%, rgba(14, 165, 233, 0.05), transparent 25rem),
			linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
		min-height: 100vh;
		color: #0f172a;
	}

	.shell {
		max-width: 72rem;
		margin: 0 auto;
	}

	.page-header {
		margin-bottom: 2rem;
	}

	.page-heading {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.header-links {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
	}

	h1 {
		margin: 0;
		font-size: 2.5rem;
		font-weight: 900;
		letter-spacing: -0.05em;
	}

	.secondary-link {
		display: inline-flex;
		align-items: center;
		height: 2.6rem;
		padding: 0 1rem;
		border-radius: 0.75rem;
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #0f172a;
		font-size: 0.88rem;
		font-weight: 850;
		text-decoration: none;
		transition: all 0.15s ease;
	}

	.secondary-link:hover {
		border-color: #93c5fd;
		color: #2563eb;
	}

	.pricing-card-panel {
		padding: 1.5rem;
		background: rgba(255, 255, 255, 0.92);
		border: 1px solid #dbe7f3;
		border-radius: 1.5rem;
		box-shadow: 0 14px 30px -24px rgba(15, 23, 42, 0.45);
		backdrop-filter: blur(12px);
	}

	.shipping-card {
		margin-top: 1.5rem;
	}

	.pricing-card-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		flex-wrap: wrap;
		margin-bottom: 1.25rem;
	}

	.pricing-card-header h2 {
		margin: 0;
		font-size: 1.35rem;
		font-weight: 850;
		letter-spacing: -0.03em;
	}

	.panel-copy {
		margin: 0.35rem 0 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.5;
	}

	.pricing-form {
		display: grid;
		gap: 1rem;
	}

	.pricing-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 1rem;
	}

	.pricing-grid label {
		display: grid;
		gap: 0.45rem;
		font-size: 0.9rem;
		font-weight: 700;
		color: #334155;
	}

	.pricing-grid small {
		font-size: 0.78rem;
		font-weight: 500;
		line-height: 1.4;
		color: #64748b;
	}

	.pricing-grid input {
		width: 100%;
		padding: 0.8rem 0.9rem;
		border: 1px solid #cbd5e1;
		border-radius: 0.85rem;
		background: #fff;
		color: #0f172a;
		font: inherit;
	}

	.pricing-grid textarea {
		width: 100%;
		padding: 0.8rem 0.9rem;
		border: 1px solid #cbd5e1;
		border-radius: 0.85rem;
		background: #fff;
		color: #0f172a;
		font: inherit;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		resize: vertical;
	}

	.pricing-grid input:focus {
		outline: 2px solid #93c5fd;
		outline-offset: 2px;
		border-color: #60a5fa;
	}

	.pricing-grid textarea:focus {
		outline: 2px solid #93c5fd;
		outline-offset: 2px;
		border-color: #60a5fa;
	}

	.wide-field {
		grid-column: 1 / -1;
	}

	.materials-stack {
		display: grid;
		gap: 1rem;
	}

	.material-editor {
		padding: 1rem;
		border: 1px solid #dbe7f3;
		border-radius: 1.1rem;
		background: #f8fbff;
	}

	.material-editor-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		margin-bottom: 1rem;
		flex-wrap: wrap;
	}

	.material-editor-header h3 {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 850;
		letter-spacing: -0.02em;
	}

	.material-editor-header p {
		margin: 0.3rem 0 0;
		color: #64748b;
		font-size: 0.85rem;
		font-weight: 600;
	}

	.pricing-form-footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		flex-wrap: wrap;
	}

	.pricing-form-message {
		min-height: 1.5rem;
	}

	.form-message {
		margin: 0;
		font-size: 0.92rem;
		font-weight: 700;
	}

	.form-message.error {
		color: #b91c1c;
	}

	.form-message.success {
		color: #166534;
	}

	.primary-button {
		border: 0;
		border-radius: 0.85rem;
		padding: 0.85rem 1.1rem;
		background: linear-gradient(135deg, #2563eb, #0ea5e9);
		color: #fff;
		font-size: 0.9rem;
		font-weight: 850;
		cursor: pointer;
	}

	.primary-button:hover {
		filter: brightness(1.03);
	}

	.secondary-button,
	.delete-button {
		border-radius: 0.85rem;
		padding: 0.8rem 1rem;
		font-size: 0.88rem;
		font-weight: 800;
		cursor: pointer;
	}

	.secondary-button {
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #0f172a;
	}

	.delete-button {
		border: 1px solid #fecaca;
		background: #fff1f2;
		color: #b91c1c;
	}

	.delete-button:disabled {
		cursor: not-allowed;
		opacity: 0.55;
	}
</style>
