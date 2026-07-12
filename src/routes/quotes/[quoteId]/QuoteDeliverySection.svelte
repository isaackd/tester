<script lang="ts">
	import LocationIcon from "~icons/ion/location-outline";
	import TruckIcon from "~icons/ion/car-outline";
	import {
		formatPickupAddress,
		formatShippingCurrency,
		formatTransitTime,
		type DeliveryAddressState,
		type ShippingAddress,
		type ShippingRate,
	} from "./page.shared";

	let {
		isManualReview,
		fulfillmentMethod = $bindable(),
		pickupAddress,
		quantityNeedsShippingRefresh,
		hasParcelForShipping,
		deliveryAddress = $bindable(),
		deliveryRegions,
		regionLabel,
		postalCodeLabel,
		isValidatingDeliveryAddress,
		isLoadingShippingRates,
		hasValidDeliveryPostalCode,
		deliveryAddressError,
		shippingRatesError,
		availableRates,
		displayedRates,
		selectedShippingRateObjectId = $bindable(),
	}: Props = $props();

	type Props = {
		isManualReview: boolean;
		fulfillmentMethod: "pickup" | "delivery";
		pickupAddress: ShippingAddress;
		quantityNeedsShippingRefresh: boolean;
		hasParcelForShipping: boolean;
		deliveryAddress: DeliveryAddressState;
		deliveryRegions: { code: string; label: string }[];
		regionLabel: string;
		postalCodeLabel: string;
		isValidatingDeliveryAddress: boolean;
		isLoadingShippingRates: boolean;
		hasValidDeliveryPostalCode: boolean;
		deliveryAddressError: string;
		shippingRatesError: string;
		availableRates: ShippingRate[];
		displayedRates: ShippingRate[];
		selectedShippingRateObjectId: string;
	};
</script>

<section class="delivery-panel">
	<div class="section-head delivery-head">
		<div>
			<h3>Delivery</h3>
			<p class="section-copy">
				{#if isManualReview}
					Choose pickup or enter a delivery address so we can review fulfillment for this quote.
				{:else}
					Choose local pickup or enter a delivery address to see live shipping options.
				{/if}
			</p>
		</div>
	</div>

	<div class="delivery-methods">
		<button
			type="button"
			class:active-method={fulfillmentMethod === "delivery"}
			class="delivery-method-card"
			onclick={() => (fulfillmentMethod = "delivery")}
		>
			<span class="method-icon" aria-hidden="true">
				<TruckIcon />
			</span>
			<span class="method-copy">
				<strong>Delivery</strong>
				<span>
					{isManualReview
						? "Share your address for a manual shipping review."
						: "See live carrier rates for your address."}
				</span>
			</span>
		</button>

		<button
			type="button"
			class:active-method={fulfillmentMethod === "pickup"}
			class="delivery-method-card"
			onclick={() => (fulfillmentMethod = "pickup")}
		>
			<span class="method-icon" aria-hidden="true">
				<LocationIcon />
			</span>
			<span class="method-copy">
				<strong>Local pickup</strong>
				<span>Pick up your order in Toronto.</span>
			</span>
		</button>
	</div>

	{#if fulfillmentMethod === "pickup"}
		<div class="pickup-card">
			<p class="pickup-kicker">Pickup location</p>
			<h4>{pickupAddress.name}</h4>
			<p>{formatPickupAddress(pickupAddress)}</p>
			{#if pickupAddress.phone}
				<p>{pickupAddress.phone}</p>
			{/if}
		</div>
	{:else}
		<div class="delivery-flow">
			{#if quantityNeedsShippingRefresh}
				<div class="inline-note warning">
					Update the quote quantity first to refresh the parcel used for delivery rates.
				</div>
			{:else if isManualReview}
				<div class="inline-note">
					We’ll review this quote manually and confirm shipping after we receive your address.
				</div>
			{:else if !hasParcelForShipping}
				<div class="inline-note warning">
					We need slice dimensions and weight before we can estimate shipping for this quote.
				</div>
			{/if}

			<div class="address-grid">
				<label class="full">
					<span>Full name *</span>
					<input bind:value={deliveryAddress.name} type="text" autocomplete="name" />
				</label>

				<input type="hidden" name="delivery_country_code" value="CA" />

				<label class="full">
					<span>Address line 1 *</span>
					<input
						bind:value={deliveryAddress.address_line_1}
						type="text"
						autocomplete="address-line1"
					/>
				</label>

				<label class="full">
					<span>Address line 2</span>
					<input
						bind:value={deliveryAddress.address_line_2}
						type="text"
						autocomplete="address-line2"
						placeholder="Apt., suite, unit number, etc. (optional)"
					/>
				</label>

				<label class="full">
					<span>City *</span>
					<input
						bind:value={deliveryAddress.city_locality}
						type="text"
						autocomplete="address-level2"
					/>
				</label>

				<label>
					<span>{regionLabel} *</span>
					<select bind:value={deliveryAddress.state_province} autocomplete="address-level1">
						<option value="">Select</option>
						{#each deliveryRegions as region}
							<option value={region.code}>{region.label}</option>
						{/each}
					</select>
				</label>

				<label>
					<span>{postalCodeLabel} *</span>
					<input bind:value={deliveryAddress.postal_code} type="text" autocomplete="postal-code" />
				</label>

				<label class="full">
					<span>Phone number</span>
					<input bind:value={deliveryAddress.phone} type="text" autocomplete="tel" />
				</label>
			</div>

			{#if isValidatingDeliveryAddress || (!isManualReview && isLoadingShippingRates)}
				<p class="delivery-hint">
					{isValidatingDeliveryAddress
						? "Validating your address..."
						: "Calculating shipping..."}
				</p>
			{/if}

			{#if fulfillmentMethod === "delivery" && !hasValidDeliveryPostalCode}
				<div class="inline-note error-note">Enter a valid Canadian postal code.</div>
			{/if}

			{#if deliveryAddressError}
				<div class="inline-note error-note">{deliveryAddressError}</div>
			{/if}

			{#if !isManualReview && shippingRatesError}
				<div class="inline-note error-note">{shippingRatesError}</div>
			{/if}

			{#if !isManualReview && availableRates.length > 0}
				<div class="delivery-options">
					<div class="delivery-options-head">
						<div>
							<h4>Select a delivery option</h4>
						</div>
					</div>

					<div class="featured-rates">
						{#each displayedRates as rate}
							<button
								type="button"
								class:selected-rate={selectedShippingRateObjectId === rate.objectId}
								class="featured-rate-card rate-select-card"
								onclick={() => {
									selectedShippingRateObjectId = rate.objectId;
								}}
							>
								<div class="featured-rate-top">
									<div>
										<h4>{rate.servicelevel.name ?? "Service level unavailable"}</h4>
										<p>{rate.provider} · {formatTransitTime(rate)}</p>
									</div>
									<strong>{formatShippingCurrency(rate.amount, rate.currency)}</strong>
								</div>
								<div class="featured-rate-bottom">
									{#if rate.arrivesBy}
										<p class="featured-arrival">Arrives by {rate.arrivesBy}</p>
									{/if}
								</div>
							</button>
						{/each}
					</div>
				</div>
			{/if}
		</div>
	{/if}
</section>

<style>
	.delivery-panel {
		margin-top: 1.5rem;
		padding-top: 1.5rem;
		border-top: 1px solid #e2e8f0;
		display: grid;
		gap: 1rem;
	}

	.section-head {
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

	.section-copy {
		margin: 0;
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.6;
		max-width: 24rem;
	}

	.delivery-head {
		margin-bottom: 0;
	}

	.delivery-methods {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem;
	}

	.delivery-method-card {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		padding: 1rem;
		border: 1px solid #cbd5e1;
		border-radius: 1.1rem;
		background: #ffffff;
		color: #0f172a;
		text-align: left;
		transition: border-color 160ms ease;
	}

	.delivery-method-card.active-method {
		border-color: #2563eb;
	}

	.method-icon {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 3rem;
		height: 3rem;
		border-radius: 0.9rem;
		background: #dbeafe;
		color: #1d4ed8;
	}

	.method-icon :global(svg) {
		width: 1.45rem;
		height: 1.45rem;
		fill: currentColor;
	}

	.method-copy {
		display: grid;
		gap: 0.2rem;
	}

	.method-copy strong {
		font-size: 1rem;
	}

	.method-copy span {
		color: #64748b;
		font-size: 0.92rem;
		line-height: 1.45;
	}

	.pickup-card {
		display: grid;
		gap: 1rem;
		padding: 1.1rem;
		border: 1px solid #d8e1ee;
		border-radius: 1.1rem;
		background: #ffffff;
	}

	.delivery-flow {
		display: grid;
		gap: 1rem;
	}

	.pickup-kicker,
	.delivery-hint,
	.featured-arrival {
		margin: 0;
	}

	.pickup-kicker {
		color: #2563eb;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}

	.pickup-card h4,
	.pickup-card p {
		margin: 0;
	}

	.pickup-card p {
		color: #475569;
		line-height: 1.55;
	}

	.inline-note {
		padding: 0.9rem 1rem;
		border: 1px solid #bfdbfe;
		border-radius: 0.95rem;
		background: rgba(239, 246, 255, 0.95);
		color: #1d4ed8;
		font-size: 0.92rem;
		line-height: 1.5;
	}

	.inline-note.warning {
		border-color: #fcd34d;
		background: #fffbeb;
		color: #92400e;
	}

	.inline-note.error-note {
		border-color: #fecaca;
		background: #fef2f2;
		color: #991b1b;
	}

	.address-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem 0.75rem;
	}

	.address-grid .full {
		grid-column: 1 / -1;
	}

	.address-grid label {
		display: grid;
		gap: 0.4rem;
	}

	.address-grid label span {
		font-size: 0.92rem;
		font-weight: 600;
		color: #334155;
	}

	.address-grid input,
	.address-grid select {
		width: 100%;
		min-height: 2.95rem;
		padding: 0.82rem 0.95rem;
		border: 1px solid #d8e1ee;
		border-radius: 0.75rem;
		background: #ffffff;
		color: #0f172a;
		font: inherit;
	}

	.address-grid input:focus,
	.address-grid select:focus {
		outline: none;
		border-color: rgba(37, 99, 235, 0.55);
		box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.1);
	}

	.delivery-hint {
		color: #64748b;
		font-size: 0.88rem;
		line-height: 1.5;
	}

	.delivery-options {
		display: grid;
		gap: 0.85rem;
	}

	.delivery-options-head h4 {
		margin: 0;
		font-size: 1rem;
		line-height: 1.3;
	}

	.featured-rates {
		display: grid;
		gap: 0.85rem;
	}

	.featured-rate-card {
		width: 100%;
		padding: 1rem;
		border: 1px solid #dbe4ee;
		border-radius: 1rem;
		background: #ffffff;
	}

	.rate-select-card {
		text-align: left;
		font: inherit;
		color: inherit;
		cursor: pointer;
		transition:
			border-color 0.18s ease,
			background-color 0.18s ease,
			transform 0.18s ease;
	}

	.rate-select-card:hover {
		transform: translateY(-1px);
		border-color: #93c5fd;
		background: #f8fbff;
	}

	.rate-select-card:focus-visible {
		outline: none;
		border-color: #2563eb;
		background: #f8fbff;
		box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
	}

	.rate-select-card.selected-rate {
		border-color: #2563eb;
		background: #eff6ff;
	}

	.featured-rate-top {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: start;
	}

	.featured-rate-top h4,
	.featured-rate-top p,
	.featured-rate-top strong {
		margin: 0;
	}

	.featured-rate-top h4 {
		font-size: 1.05rem;
		line-height: 1.3;
	}

	.featured-rate-top p,
	.featured-arrival {
		color: #475569;
		font-size: 0.92rem;
		line-height: 1.5;
	}

	.featured-rate-top strong {
		font-size: 1.2rem;
		line-height: 1.2;
		color: #0f172a;
	}

	.featured-rate-bottom {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 0.75rem;
		margin-top: 0.8rem;
	}

	@media (max-width: 720px) {
		.section-head {
			flex-direction: column;
			align-items: start;
		}

		.delivery-methods,
		.address-grid {
			grid-template-columns: 1fr;
		}

		.featured-rate-top {
			flex-direction: column;
		}

		.featured-rate-bottom {
			flex-direction: column;
			align-items: start;
		}
	}
</style>
