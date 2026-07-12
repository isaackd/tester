<script lang="ts">
	import ChevronDownIcon from "~icons/ion/chevron-down-outline";
	import { getEffectiveVolumeMm3, type Unit } from "$lib/quotePricing";
	import { formatUnitLabel } from "./orderDisplay";

	type Dimensions = {
		x: number;
		y: number;
		z: number;
	};

	interface Props {
		unit: Unit;
		materialTitle: string;
		finish?: string | null;
		quantity: number;
		customerNotes?: string | null;
		modelVolumeMm3: number;
		modelAnalysisJson?: string | null;
		estimatedPrintTime?: string | null;
		filamentUsage?: string | null;
		collapsed?: boolean;
	}

	let {
		unit,
		materialTitle,
		finish = null,
		quantity,
		customerNotes = null,
		modelVolumeMm3,
		modelAnalysisJson = null,
		estimatedPrintTime = null,
		filamentUsage = null,
		collapsed = false,
	}: Props = $props();

	const finishLabel = $derived(finish?.trim() || "Standard finish");
	const noteText = $derived(customerNotes?.trim() || "None");
	const hasCustomerNotes = $derived(Boolean(customerNotes?.trim()));
	const modelDimensions = $derived(parseModelDimensions(modelAnalysisJson));
	const volumeLabel = $derived(
		`${Math.round(getEffectiveVolumeMm3(modelVolumeMm3, unit)).toLocaleString()} mm³`
	);
	const dimensionsLabel = $derived(formatDimensions(modelDimensions, unit));

	function parseModelDimensions(analysisJson: string | null | undefined): Dimensions | null {
		if (!analysisJson) {
			return null;
		}

		try {
			const parsed = JSON.parse(analysisJson) as {
				sizeX?: number;
				sizeY?: number;
				sizeZ?: number;
			};

			if (parsed.sizeX && parsed.sizeY && parsed.sizeZ) {
				return {
					x: parsed.sizeX,
					y: parsed.sizeY,
					z: parsed.sizeZ,
				};
			}
		} catch {
			return null;
		}

		return null;
	}

	function formatDimensions(dimensions: Dimensions | null, unit: Unit) {
		if (!dimensions) {
			return "Preview unavailable";
		}

		const formatter = new Intl.NumberFormat("en-US", {
			minimumFractionDigits: 1,
			maximumFractionDigits: 1,
		});

		return `${[dimensions.x, dimensions.y, dimensions.z]
			.map((value) => formatter.format(value))
			.join(" × ")} ${unit}`;
	}
</script>

<details class="card config-card" open={!collapsed}>
	<summary class="card-header">
		<div>
			<h3>Configuration</h3>
			<p class="card-subtitle">
				{collapsed
					? "Tap to review the quote details."
					: "Selected print settings and customer notes."}
			</p>
		</div>
		<span class="summary-chev" aria-hidden="true"><ChevronDownIcon /></span>
	</summary>
	<div class="card-body">
		<div class="detail-grid">
			<div class="detail-item">
				<span>Unit</span>
				<strong>{formatUnitLabel(unit)}</strong>
			</div>
			<div class="detail-item">
				<span>Material</span>
				<strong>{materialTitle}</strong>
			</div>
			<div class="detail-item">
				<span>Finish</span>
				<strong>{finishLabel}</strong>
			</div>
			<div class="detail-item">
				<span>Quantity</span>
				<strong>x{quantity}</strong>
			</div>
			<div class="detail-item">
				<span>Model Volume</span>
				<strong>{volumeLabel}</strong>
			</div>
			<div class="detail-item detail-item">
				<span>Dimensions</span>
				<strong>{dimensionsLabel}</strong>
			</div>
			{#if estimatedPrintTime}
				<div class="detail-item">
					<span>Est. Print Time</span>
					<strong>{estimatedPrintTime}</strong>
				</div>
			{/if}
			{#if filamentUsage}
				<div class="detail-item">
					<span>Filament Usage</span>
					<strong>{filamentUsage}</strong>
				</div>
			{/if}
		</div>

		<div class="customer-notes">
			<p class="customer-notes-label">Customer Notes</p>
			<p class="customer-notes-text" class:empty={!hasCustomerNotes}>{noteText}</p>
		</div>
	</div>
</details>

<style>
	.card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.5rem;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
		overflow: hidden;
	}

	.config-card {
		width: 100%;
	}

	.config-card summary {
		list-style: none;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.config-card summary::-webkit-details-marker {
		display: none;
	}

	.card-header {
		padding: 1.25rem 1.5rem;
		border-bottom: 1px solid #f1f5f9;
	}

	.card-header h3 {
		margin: 0;
		font-size: 1.1rem;
		font-weight: 850;
		letter-spacing: -0.02em;
	}

	.card-subtitle {
		margin: 0.35rem 0 0;
		color: #64748b;
		font-size: 0.85rem;
		font-weight: 500;
	}

	.card-body {
		padding: 1.5rem;
	}

	.config-card[open] .summary-chev {
		transform: rotate(180deg);
	}

	.summary-chev {
		color: #94a3b8;
		font-size: 1rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.2s ease;
	}

	.detail-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem 1.25rem;
	}

	.detail-item {
		display: grid;
		gap: 0.25rem;
	}

	.detail-item span {
		font-size: 0.7rem;
		font-weight: 850;
		text-transform: uppercase;
		color: #64748b;
		letter-spacing: 0.11em;
	}

	.detail-item strong {
		color: #0f172a;
	}

	.customer-notes {
		margin-top: 1.25rem;
		padding-top: 1.25rem;
		border-top: 1px solid #e2e8f0;
		display: grid;
		gap: 0.45rem;
	}

	.customer-notes-label {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #64748b;
	}

	.customer-notes-text {
		margin: 0;
		color: #475569;
		line-height: 1.6;
		font-weight: 500;
		white-space: pre-wrap;
	}

	.customer-notes-text.empty {
		font-style: italic;
		color: #94a3b8;
	}

	@media (max-width: 640px) {
		.detail-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
