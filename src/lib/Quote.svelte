<script lang="ts">
	import Add from "~icons/ion/Add";
	import Subtract from "~icons/ion/Remove";

	import Share from "~icons/ion/ShareOutline";
	import Copy from "~icons/ion/CopyOutline";

	import materials, { type MaterialId } from "./materials";
	import { calculateQuotePrice } from "./quotePricing";
	import { resolve } from "$app/paths";

	interface Props {
		modelVolume: number;
		unit: "mm" | "cm" | "in";
		materialChosen: MaterialId;
		infill?: number;
		quoteId: string;
		onPayClick: () => void;
	}

	let quantity = $state(1);
	let { modelVolume, unit, materialChosen, infill = 100, quoteId, onPayClick }: Props = $props();

	let quotePrice = $derived(
		calculateQuotePrice({
			volumeMm3: modelVolume,
			unit,
			material: materialChosen,
			infill,
			quantity,
			sliceMetrics: {
				estimatedPrintTimeSeconds: 0,
				filamentUsedGrams: 0,
			},
		})
	);
	let price = $derived(quotePrice?.total ?? 0);
	let orderFees = $derived(quotePrice?.feesSubtotal ?? 0);
	let materialPrice = $derived(materials[materialChosen].pricePerMm3);

	function onSub() {
		if (quantity > 1) {
			quantity -= 1;
		}
	}

	function onAdd() {
		quantity += 1;
	}
</script>

<div class="root">
	<div class="estimate">
		<div class="cost">
			<span class="label">Cost estimate</span>
			<span class="price">
				${price.toFixed(2)}
				<!-- <NumberFlow
					value={price}
					format={{ style: "currency", currency: "CAD" }}
					willChange={true}
				/> -->
			</span>
		</div>

		<div class="numselect">
			<button onclick={onSub}>
				<Subtract />
			</button>
			<!-- <NumberFlow value={quantity} willChange={true} /> -->
			{quantity}
			<button onclick={onAdd}>
				<Add />
			</button>
		</div>
	</div>

	<div class="info">
		<p class="label">PRINT DETAILS</p>
		<div class="info-cards">
			<div class="info-card">
				<p class="card-title">MATERIAL</p>
				<p class="card-content">{materialChosen}</p>
			</div>
			<div class="info-card">
				<p class="card-title">PROCESS</p>
				<p class="card-content">SLS</p>
			</div>
			<div class="info-card">
				<p class="card-title">FINISH</p>
				<p class="card-content">Black</p>
			</div>
			<div class="info-card">
				<p class="card-title">QUANTITY</p>
				<p class="card-content">1 unit</p>
			</div>
		</div>
		<div>Material Price / mm3: ${materialPrice}</div>
	</div>
	<div class="add-info">
		<div class="row">
			<span>Model Volume</span>
			<span>{Math.round(quotePrice?.effectiveVolumeMm3 ?? 0)} mm3</span>
		</div>
		<div class="row">
			<span>Material Subtotal</span>
			<span>${(quotePrice?.materialSubtotal ?? 0).toFixed(2)}</span>
		</div>
		<div class="row">
			<span>Setup & Fees</span>
			<span>${orderFees.toFixed(2)}</span>
		</div>
	</div>
	<!-- <div class="date">
		<span class="label">Pick up</span>
		<div>June 14, 2025</div>
	</div>
	<div class="address">
		<span class="label">Address</span>
		<div>205 Humber College Blvd</div>
	</div> -->

	<div class="actions">
		<!-- <div class="share-actions">
			<button>
				<Share />
				Share
			</button>
			<button>
				<Copy />
				Copy ID
			</button>
		</div> -->
		<form method="POST" action={resolve("/api/checkout/[quoteId]", { quoteId })}>
			<button class="order-button primary">Pay</button>
		</form>
	</div>
</div>

<style>
	.label {
		font-weight: 600;
		width: 100%;
		margin-bottom: 1rem;
		border-bottom: 1px solid rgba(0, 0, 0, 0.05);
		padding-bottom: 1rem;
	}
	.info-cards {
		display: grid;
		grid-template-columns: 1fr 1fr;
		width: 100%;

		gap: 0.5rem;
	}
	.info-card {
		background-color: #f0f1f2;
		border-radius: 0.5rem;
		padding: 0.5rem 1rem;
	}

	.card-title {
		font-size: 0.7rem;
		opacity: 0.4;
		margin-bottom: 0;
		font-weight: 500;
	}

	.card-content {
		margin-top: 0.5rem;
		font-weight: 500;
	}

	.row {
		display: flex;
		justify-content: space-between;
	}

	.actions button {
		width: 100%;
	}

	.actions {
		margin-top: 2rem;
	}

	form {
		max-width: 500px;
		margin: 0 auto;
	}

	.order-button {
		background: linear-gradient(to right, #414ff4, #2433e2);
		color: white;
		padding-top: 20px;
		padding-bottom: 20px;
		border-radius: 24px;
		font-size: 1rem;
		font-weight: 500;
	}
	.estimate {
		display: flex;
		flex-flow: row nowrap;

		justify-content: center;

		align-items: center;

		gap: 3rem;
	}
	.cost {
		display: flex;
		flex-flow: column nowrap;

		align-items: center;
	}

	.numselect {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;

		border: 1px solid rgba(0, 0, 0, 0.1);
		border-radius: 8px;
		min-width: 140px;

		& button {
			background-color: transparent;
		}
	}

	.price {
		font-weight: bold;
		font-size: 1.4rem;
	}

	.info {
		margin-top: 2rem;
	}

	.info {
		display: flex;
		flex-flow: column;

		justify-content: center;
		align-items: center;

		margin-bottom: 1rem;
	}
</style>
