<script lang="ts">
	import { invalidateAll } from "$app/navigation";
	import type { ActionData } from "./$types";
	import ModelViewer from "$lib/ModelViewer.svelte";
	import QuoteActions from "./QuoteActions.svelte";
	import QuoteDeliverySection from "./QuoteDeliverySection.svelte";
	import QuoteSummarySection from "./QuoteSummarySection.svelte";
	import QuoteTotalsSection from "./QuoteTotalsSection.svelte";
	import { getMaterialPalette } from "$lib/materialColors";
	import { materialConfigToCatalog, type MaterialId } from "$lib/materials";
	import { regionsByCountry } from "$lib/shipping/addressOptions";
	import { getEffectiveVolumeMm3, type Unit } from "$lib/quotePricing";
	import { calculateTaxAmounts } from "$lib/tax";
	import {
		type ColorChoice,
		type DeliveryAddressState,
		type Dimensions,
		type QuotePageData,
		type ShippingAddressValidationResponse,
		type ShippingRate,
		type ShippingRatesResponse,
	} from "./page.shared";

	const canadianPostalCodePattern =
		/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]\d[ABCEGHJ-NPRSTV-Z]\d$/i;

	function normalizeCanadianPostalCode(value: string) {
		return value.replace(/\s+/g, "").trim().toUpperCase();
	}

	function isValidCanadianPostalCode(value: string) {
		return canadianPostalCodePattern.test(normalizeCanadianPostalCode(value));
	}

	let { data, form = null }: { data: QuotePageData; form?: ActionData | null } = $props();

	const materials = $derived(materialConfigToCatalog(data.materialConfig));
	let viewer: { applyPrintingMaterial?: (material: MaterialId) => void } | null = $state(null);

	const quote = $derived(data.quote);
	const activeMaterial = $derived(materials[quote.material]);
	const pickupAddress = $derived(data.shipping.pickupAddress);
	const finishLabel = $derived(quote.finish?.trim() || "Standard finish");
	const selectedColor = $derived.by(() => {
		const palette = getMaterialPalette(activeMaterial);
		const match = palette.find((color) => color.label.toLowerCase() === finishLabel.toLowerCase());

		return match ?? palette[0];
	});
	const modelDimensions = $derived(parseModelDimensions(quote.model.analysisJson));
	let quantity = $state(1);
	let technicianNotes = $state("");
	let savedQuantity = $state(1);
	let savedNotes = $state("");
	let quoteStatus = $state<QuotePageData["quote"]["status"]>("quoted");
	let reviewMessage = $state("");
	let pricing = $state<QuotePageData["pricing"]>(null);
	let isUpdatingQuote = $state(false);
	let actionError = $state("");
	let actionNotice = $state("");
	let actionNoticeTimer: ReturnType<typeof setTimeout> | null = null;
	let shippingLookupTimer: ReturnType<typeof setTimeout> | null = null;
	let shippingRequestSerial = 0;
	let deliveryValidationRequestSerial = 0;
	let fulfillmentMethod = $state<"pickup" | "delivery">("delivery");
	let isLoadingShippingRates = $state(false);
	let isValidatingDeliveryAddress = $state(false);
	let shippingRatesError = $state("");
	let shippingRatesResponse = $state<ShippingRatesResponse | null>(null);
	let deliveryAddressError = $state("");
	let lastResolvedShippingSignature = $state("");
	let lastResolvedDeliveryValidationSignature = $state("");
	let selectedShippingRateObjectId = $state("");
	let lastSyncedQuoteKey = $state("");
	let lastSyncedFulfillmentKey = $state("");
	const submitError = $derived(form?.error ?? "");
	const quoteTotal = $derived(pricing?.total ?? null);
	const selectedShippingRate = $derived.by(
		() =>
			availableRates.find((rate) => rate.objectId === selectedShippingRateObjectId) ??
			featuredRates[0]?.rate ??
			null
	);
	const shippingAmount = $derived.by(() => {
		if (fulfillmentMethod !== "delivery" || !selectedShippingRate) {
			return 0;
		}

		const amount = Number(selectedShippingRate.amount);
		return Number.isFinite(amount) ? amount : 0;
	});
	const taxPreview = $derived.by(() => {
		if (quoteTotal == null || isManualReview) {
			return null;
		}

		if (fulfillmentMethod === "delivery" && !selectedShippingRate) {
			return null;
		}

		const summary = calculateTaxAmounts({
			subtotalAmount: Math.round(quoteTotal * 100),
			shippingAmount: Math.round(shippingAmount * 100),
			countryCode:
				fulfillmentMethod === "pickup" ? pickupAddress.country_code : deliveryAddress.country_code,
			provinceCode:
				fulfillmentMethod === "pickup"
					? pickupAddress.state_province
					: deliveryAddress.state_province,
		});

		return {
			...summary,
			taxAmountDollars: summary.taxAmount / 100,
			totalAmountDollars: summary.totalAmount / 100,
		};
	});
	const totalWithShipping = $derived.by(() => {
		return taxPreview?.totalAmountDollars ?? null;
	});
	const deliveryNeedsRateSelection = $derived(
		fulfillmentMethod === "delivery" && !selectedShippingRate
	);
	const isDirty = $derived(
		quantity !== savedQuantity || technicianNotes.trim() !== savedNotes.trim()
	);
	const isManualReview = $derived(quoteStatus === "needs_review");
	const primaryActionLabel = $derived.by(() => {
		if (isUpdatingQuote) {
			return "Updating quote...";
		}

		if (isDirty) {
			return "Update quote";
		}

		// if (!data.isSignedIn) {
		// 	return isManualReview ? "Submit for review" : "Submit order";
		// }

		return isManualReview ? "Submit for review" : "Submit order";
	});
	let deliveryAddress = $state<DeliveryAddressState>(getSavedDeliveryAddress(null));
	const deliveryRegions = $derived(regionsByCountry[deliveryAddress.country_code] ?? []);
	const regionLabel = $derived("Province");
	const postalCodeLabel = $derived("Postal code");
	const hasParcelForShipping = $derived(Boolean(data.shipping.parcel));
	const quantityNeedsShippingRefresh = $derived(quantity !== data.shipping.quoteQuantity);
	const hasRequiredDeliveryFields = $derived(
		Boolean(
			deliveryAddress.name.trim() &&
			deliveryAddress.address_line_1.trim() &&
			deliveryAddress.city_locality.trim() &&
			deliveryAddress.state_province.trim() &&
			deliveryAddress.postal_code.trim() &&
			deliveryAddress.country_code
		)
	);
	const hasValidDeliveryPostalCode = $derived(
		deliveryAddress.postal_code.trim() === "" ||
			isValidCanadianPostalCode(deliveryAddress.postal_code)
	);
	const isDeliveryDestinationComplete = $derived(
		Boolean(hasRequiredDeliveryFields && isValidCanadianPostalCode(deliveryAddress.postal_code))
	);
	const normalizedDeliveryDestination = $derived.by(() => ({
		address_line_1: deliveryAddress.address_line_1.trim(),
		address_line_2: deliveryAddress.address_line_2?.trim() || undefined,
		city_locality: deliveryAddress.city_locality.trim(),
		state_province: deliveryAddress.state_province.trim(),
		postal_code: deliveryAddress.postal_code.trim(),
		country_code: deliveryAddress.country_code,
		phone: deliveryAddress.phone?.trim() || undefined,
		email: deliveryAddress.email?.trim() || undefined,
	}));
	const deliveryValidationSignature = $derived.by(() => {
		if (!isDeliveryDestinationComplete) {
			return "";
		}

		return JSON.stringify({
			address_to: normalizedDeliveryDestination,
		});
	});
	const canSubmitOrder = $derived.by(() => {
		if (!isManualReview) {
			return !deliveryNeedsRateSelection;
		}

		return fulfillmentMethod === "pickup"
			? true
			: isDeliveryDestinationComplete &&
					deliveryValidationSignature === lastResolvedDeliveryValidationSignature &&
					!isValidatingDeliveryAddress &&
					deliveryAddressError.trim() === "";
	});
	const shippingAddressPayload = $derived.by(() => ({
		name: deliveryAddress.name.trim() || "Customer",
		...normalizedDeliveryDestination,
	}));
	const shippingRequestSignature = $derived.by(() => {
		if (!isDeliveryDestinationComplete || !data.shipping.parcel || quantityNeedsShippingRefresh) {
			return "";
		}

		return JSON.stringify({
			address_to: normalizedDeliveryDestination,
			parcel: data.shipping.parcel,
		});
	});
	const availableRates = $derived(shippingRatesResponse?.result?.rates ?? []);
	const cheapestRate = $derived.by(() => {
		let best: ShippingRate | null = null;

		for (const rate of availableRates) {
			if (!best || Number(rate.amount) < Number(best.amount)) {
				best = rate;
			}
		}

		return best;
	});
	const fastestDistinctRate = $derived.by(() => {
		let best: ShippingRate | null = null;
		const preferredCheapestId = cheapestRate?.objectId ?? null;

		for (const rate of availableRates) {
			if (
				preferredCheapestId &&
				availableRates.length > 1 &&
				rate.objectId === preferredCheapestId
			) {
				continue;
			}

			if (rate.estimatedDays == null) {
				continue;
			}

			if (
				!best ||
				rate.estimatedDays < (best.estimatedDays ?? Number.POSITIVE_INFINITY) ||
				(rate.estimatedDays === best.estimatedDays && Number(rate.amount) < Number(best.amount))
			) {
				best = rate;
			}
		}

		if (best || availableRates.length <= 1) {
			return best;
		}

		for (const rate of availableRates) {
			if (rate.objectId !== preferredCheapestId) {
				return rate;
			}
		}

		return best;
	});
	const featuredRates = $derived.by(() => {
		const cards = new Map<string, { rate: ShippingRate; labels: string[] }>();

		if (cheapestRate) {
			cards.set(cheapestRate.objectId, { rate: cheapestRate, labels: ["Cheapest"] });
		}

		if (fastestDistinctRate) {
			const existing = cards.get(fastestDistinctRate.objectId);
			if (existing) {
				existing.labels = ["Best", ...existing.labels, "Fastest"];
			} else {
				cards.set(fastestDistinctRate.objectId, {
					rate: fastestDistinctRate,
					labels: ["Fastest"],
				});
			}
		}

		return [...cards.values()].sort((left, right) =>
			left.labels.includes("Best") ? -1 : right.labels.includes("Best") ? 1 : 0
		);
	});
	const displayedRates = $derived(featuredRates.map((featured) => featured.rate));

	$effect(() => {
		const nextFulfillmentKey = JSON.stringify(data.savedFulfillment ?? null);
		const nextQuoteKey = JSON.stringify({
			quantity: data.quote.quantity,
			notes: data.quote.notes ?? "",
			status: data.quote.status,
			reviewMessage: data.reviewMessage ?? "",
			pricing: data.pricing,
			parcel: data.shipping.parcel,
			quoteQuantity: data.shipping.quoteQuantity,
		});

		if (nextQuoteKey === lastSyncedQuoteKey && nextFulfillmentKey === lastSyncedFulfillmentKey) {
			return;
		}

		const currentEditableFieldsMatchServer =
			quantity === savedQuantity && technicianNotes.trim() === savedNotes.trim();

		savedQuantity = data.quote.quantity;
		savedNotes = data.quote.notes ?? "";
		quoteStatus = data.quote.status;
		reviewMessage = data.reviewMessage ?? "";
		pricing = data.pricing;

		if (currentEditableFieldsMatchServer) {
			quantity = data.quote.quantity;
			technicianNotes = data.quote.notes ?? "";
		}

		if (nextFulfillmentKey !== lastSyncedFulfillmentKey) {
			fulfillmentMethod = data.savedFulfillment?.fulfillmentMethod ?? "delivery";
			selectedShippingRateObjectId = data.savedFulfillment?.selectedRateObjectId ?? "";
			Object.assign(deliveryAddress, getSavedDeliveryAddress(data.savedFulfillment));
		}

		if (data.shipping.quoteQuantity !== quantity) {
			shippingRatesResponse = null;
			lastResolvedShippingSignature = "";
		}

		lastSyncedQuoteKey = nextQuoteKey;
		lastSyncedFulfillmentKey = nextFulfillmentKey;
	});

	$effect(() => {
		if (viewer?.applyPrintingMaterial) {
			viewer.applyPrintingMaterial(quote.material);
		}
	});

	$effect(() => {
		if (!deliveryRegions.some((region) => region.code === deliveryAddress.state_province)) {
			deliveryAddress.state_province = "";
		}
	});

	$effect(() => {
		if (fulfillmentMethod !== "delivery") {
			selectedShippingRateObjectId = "";
			return;
		}

		if (availableRates.length === 0) {
			selectedShippingRateObjectId = "";
			return;
		}

		const selectedRateStillAvailable = availableRates.some(
			(rate) => rate.objectId === selectedShippingRateObjectId
		);

		if (!selectedRateStillAvailable) {
			selectedShippingRateObjectId =
				featuredRates[0]?.rate.objectId ?? availableRates[0]?.objectId ?? "";
		}
	});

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

	function getSavedDeliveryAddress(
		savedFulfillment: QuotePageData["savedFulfillment"]
	): DeliveryAddressState {
		const savedDeliveryAddress = savedFulfillment?.address;

		return {
			name: savedDeliveryAddress?.name ?? "",
			address_line_1: savedDeliveryAddress?.address_line_1 ?? "",
			address_line_2: savedDeliveryAddress?.address_line_2 ?? "",
			city_locality: savedDeliveryAddress?.city_locality ?? "",
			state_province: savedDeliveryAddress?.state_province ?? "",
			postal_code: savedDeliveryAddress?.postal_code ?? "",
			country_code: "CA",
			phone: savedDeliveryAddress?.phone ?? "",
			email: savedDeliveryAddress?.email ?? "",
		};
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

	function modelDimensionsSummary(unit: Unit) {
		return unitPreview(unit).dimensions;
	}

	function modelVolumeSummary(unit: Unit) {
		const effectiveVolumeMm3 = getEffectiveVolumeMm3(quote.model.volumeMm3, unit);
		return `${Math.round(effectiveVolumeMm3).toLocaleString()} mm³`;
	}

	function toCurrency(value: number) {
		return new Intl.NumberFormat("en-US", {
			style: "currency",
			currency: "USD",
		}).format(value);
	}

	function isValidatedAddress(result: NonNullable<ShippingAddressValidationResponse["result"]>) {
		return result.analysis.validation_result.value.trim().toLowerCase() === "valid";
	}

	function getAddressValidationMessage(
		result: NonNullable<ShippingAddressValidationResponse["result"]>
	) {
		const firstReason = result.analysis.validation_result.reasons.find((reason) =>
			Boolean(reason.description?.trim())
		)?.description;
		const recommendedAddress = result.recommended_address?.complete_address?.trim();

		if (firstReason && recommendedAddress) {
			return `${firstReason} Try: ${recommendedAddress}.`;
		}

		if (firstReason) {
			return firstReason;
		}

		if (recommendedAddress) {
			return `We couldn't validate that Canadian delivery address. Try: ${recommendedAddress}.`;
		}

		return "Enter a valid Canadian delivery address.";
	}

	async function requestShippingRates(signature: string) {
		shippingRequestSerial += 1;
		const requestSerial = shippingRequestSerial;
		let failedDuringAddressValidation = true;
		isLoadingShippingRates = true;
		isValidatingDeliveryAddress = true;
		deliveryAddressError = "";
		shippingRatesError = "";

		try {
			const validationResponse = await fetch("/api/shipping/address-validation", {
				method: "POST",
				headers: {
					"content-type": "application/json",
				},
				body: JSON.stringify(shippingAddressPayload),
			});
			const validationResult =
				(await validationResponse.json()) as ShippingAddressValidationResponse;

			if (requestSerial !== shippingRequestSerial) {
				return;
			}

			if (!validationResponse.ok || !validationResult.success || !validationResult.result) {
				throw new Error(
					validationResult.error ?? "We couldn't validate that Canadian delivery address."
				);
			}

			if (!isValidatedAddress(validationResult.result)) {
				throw new Error(getAddressValidationMessage(validationResult.result));
			}

			isValidatingDeliveryAddress = false;
			failedDuringAddressValidation = false;

			const response = await fetch("/api/shipping/rates", {
				method: "POST",
				headers: {
					"content-type": "application/json",
				},
				body: JSON.stringify({
					address_from: pickupAddress,
					address_to: shippingAddressPayload,
					parcel: data.shipping.parcel,
				}),
			});
			const result = (await response.json()) as ShippingRatesResponse;

			if (requestSerial !== shippingRequestSerial) {
				return;
			}

			if (!response.ok || !result.success) {
				throw new Error(result.error ?? "Shipping rates are unavailable right now.");
			}

			shippingRatesResponse = result;
			lastResolvedShippingSignature = signature;
		} catch (error) {
			if (requestSerial !== shippingRequestSerial) {
				return;
			}

			shippingRatesResponse = null;
			const message =
				error instanceof Error ? error.message : "Shipping rates are unavailable right now.";

			if (failedDuringAddressValidation) {
				deliveryAddressError = message;
				shippingRatesError = "";
			} else {
				shippingRatesError = message;
			}

			lastResolvedShippingSignature = signature;
		} finally {
			if (requestSerial === shippingRequestSerial) {
				isValidatingDeliveryAddress = false;
				isLoadingShippingRates = false;
			}
		}
	}

	function formatUnitTitle(unit: Unit) {
		if (unit === "mm") return "Millimeters";
		if (unit === "cm") return "Centimeters";
		return "Inches";
	}

	async function updateQuote() {
		if (isUpdatingQuote || !isDirty) {
			return;
		}

		isUpdatingQuote = true;
		actionError = "";
		actionNotice = "";

		try {
			const response = await fetch(`/api/quotes/${quote.publicId}`, {
				method: "PATCH",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					quantity,
					notes: technicianNotes,
				}),
			});
			const result = await response.json();

			if (!response.ok || !result.success) {
				throw new Error(result.error ?? "Failed to update quote.");
			}

			savedQuantity = result.quote.quantity;
			savedNotes = result.quote.notes ?? "";
			quantity = result.quote.quantity;
			technicianNotes = result.quote.notes ?? "";
			quoteStatus = result.status;
			reviewMessage = result.reviewMessage ?? "";
			pricing = result.pricing ?? null;
			actionNotice = "Quote updated.";
			if (actionNoticeTimer) {
				clearTimeout(actionNoticeTimer);
			}
			actionNoticeTimer = setTimeout(() => {
				actionNotice = "";
				actionNoticeTimer = null;
			}, 2500);
			await invalidateAll();
		} catch (error) {
			actionError = error instanceof Error ? error.message : "Failed to update quote.";
		} finally {
			isUpdatingQuote = false;
		}
	}

	async function requestDeliveryAddressValidation(signature: string) {
		deliveryValidationRequestSerial += 1;
		const requestSerial = deliveryValidationRequestSerial;
		isValidatingDeliveryAddress = true;
		deliveryAddressError = "";

		try {
			const response = await fetch("/api/shipping/address-validation", {
				method: "POST",
				headers: {
					"content-type": "application/json",
				},
				body: JSON.stringify(shippingAddressPayload),
			});
			const result = (await response.json()) as ShippingAddressValidationResponse;

			if (requestSerial !== deliveryValidationRequestSerial) {
				return;
			}

			if (!response.ok || !result.success || !result.result) {
				throw new Error(result.error ?? "We couldn't validate that Canadian delivery address.");
			}

			if (!isValidatedAddress(result.result)) {
				throw new Error(getAddressValidationMessage(result.result));
			}

			lastResolvedDeliveryValidationSignature = signature;
		} catch (error) {
			if (requestSerial !== deliveryValidationRequestSerial) {
				return;
			}

			deliveryAddressError =
				error instanceof Error
					? error.message
					: "We couldn't validate that Canadian delivery address.";
			lastResolvedDeliveryValidationSignature = signature;
		} finally {
			if (requestSerial === deliveryValidationRequestSerial) {
				isValidatingDeliveryAddress = false;
			}
		}
	}

	$effect(() => {
		if (shippingLookupTimer) {
			clearTimeout(shippingLookupTimer);
			shippingLookupTimer = null;
		}

		if (fulfillmentMethod !== "delivery") {
			isValidatingDeliveryAddress = false;
			isLoadingShippingRates = false;
			shippingRatesResponse = null;
			deliveryAddressError = "";
			shippingRatesError = "";
			lastResolvedShippingSignature = "";
			lastResolvedDeliveryValidationSignature = "";
			return;
		}

		if (isManualReview) {
			isLoadingShippingRates = false;
			shippingRatesResponse = null;
			shippingRatesError = "";

			if (!deliveryValidationSignature) {
				isValidatingDeliveryAddress = false;
				deliveryAddressError = "";
				lastResolvedDeliveryValidationSignature = "";
				return;
			}

			if (deliveryValidationSignature === lastResolvedDeliveryValidationSignature) {
				return;
			}

			deliveryAddressError = "";

			shippingLookupTimer = setTimeout(() => {
				void requestDeliveryAddressValidation(deliveryValidationSignature);
				shippingLookupTimer = null;
			}, 900);

			return () => {
				if (shippingLookupTimer) {
					clearTimeout(shippingLookupTimer);
					shippingLookupTimer = null;
				}
			};
		}

		if (!shippingRequestSignature) {
			isValidatingDeliveryAddress = false;
			isLoadingShippingRates = false;
			shippingRatesResponse = null;
			deliveryAddressError = "";
			shippingRatesError = "";
			lastResolvedShippingSignature = "";
			return;
		}

		if (shippingRequestSignature === lastResolvedShippingSignature) {
			return;
		}

		shippingRatesResponse = null;
		selectedShippingRateObjectId = "";
		deliveryAddressError = "";
		shippingRatesError = "";

		shippingLookupTimer = setTimeout(() => {
			void requestShippingRates(shippingRequestSignature);
			shippingLookupTimer = null;
		}, 900);

		return () => {
			if (shippingLookupTimer) {
				clearTimeout(shippingLookupTimer);
				shippingLookupTimer = null;
			}
		};
	});

	$effect(() => {
		return () => {
			if (actionNoticeTimer) {
				clearTimeout(actionNoticeTimer);
			}

			if (shippingLookupTimer) {
				clearTimeout(shippingLookupTimer);
			}
		};
	});
</script>

<svelte:head>
	<title>Quote {data.quote.publicId} | Protomass 3D</title>
</svelte:head>

<section class="page">
	<div class="shell">
		<div class="layout">
			<aside class="preview-card">
				<div class="preview-top">
					<div>
						<p class="preview-kicker">Model preview</p>
					</div>
				</div>

				<div class="viewer-wrap">
					<ModelViewer bind:this={viewer} model={quote.model.id} />
				</div>
			</aside>

			<div class="content">
				<div class="panel">
					<QuoteSummarySection
						{quote}
						activeMaterialTitle={activeMaterial.title}
						{finishLabel}
						{isManualReview}
						{actionError}
						{submitError}
						{actionNotice}
						{reviewMessage}
						{quoteTotal}
						unitTitle={formatUnitTitle(quote.unit)}
						modelVolume={modelVolumeSummary(quote.unit)}
						modelDimensions={modelDimensionsSummary(quote.unit)}
						{toCurrency}
						bind:quantity
						bind:technicianNotes
					/>

					<QuoteDeliverySection
						{isManualReview}
						bind:fulfillmentMethod
						{pickupAddress}
						{quantityNeedsShippingRefresh}
						{hasParcelForShipping}
						bind:deliveryAddress
						{deliveryRegions}
						{regionLabel}
						{postalCodeLabel}
						{isValidatingDeliveryAddress}
						{isLoadingShippingRates}
						{hasValidDeliveryPostalCode}
						{deliveryAddressError}
						{shippingRatesError}
						{availableRates}
						{displayedRates}
						bind:selectedShippingRateObjectId
					/>

					<QuoteTotalsSection
						{isManualReview}
						{fulfillmentMethod}
						{selectedShippingRate}
						{quoteTotal}
						{taxPreview}
						{totalWithShipping}
						{toCurrency}
					/>

					<QuoteActions
						{isDirty}
						{isUpdatingQuote}
						{primaryActionLabel}
						{updateQuote}
						{isManualReview}
						{canSubmitOrder}
						{fulfillmentMethod}
						{deliveryAddress}
						{selectedShippingRateObjectId}
					/>
				</div>
			</div>
		</div>
	</div>
</section>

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

	.shell {
		max-width: 80rem;
		margin: 0 auto;
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(20rem, 0.95fr) minmax(0, 1.25fr);
		gap: 1.25rem;
		align-items: start;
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

	.preview-kicker {
		margin: 0 0 0.6rem;
		color: #2563eb;
		font-size: 0.74rem;
		font-weight: 850;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	.viewer-wrap {
		overflow: hidden;
		border-radius: 1.2rem;
	}

	.content {
		display: grid;
		gap: 1rem;
	}

	.panel {
		padding: 1.25rem;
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
	}
</style>
