<script lang="ts">
	import { resolve } from "$app/paths";
	import { enhance } from "$app/forms";
	import { onDestroy } from "svelte";
	import ChevronDownIcon from "~icons/ion/chevron-down-outline";
	import { cacheModelFile } from "$lib/idb";
	import { materialConfigToCatalog, type MaterialConfig } from "$lib/materials";
	import type { MaterialKey, Unit } from "$lib/quotePricing";
	import {
		formatOrderDate,
		getDisplayOrderStatus,
		getDisplayOrderStatusLabelForFulfillment,
		isInvoicePaid,
	} from "$lib/orders/orderDisplay";
	import { getAllowedOrderStatusTransitions } from "$lib/orders/orderStatus";
	import { centsToDollars, getOrderPricing } from "$lib/orders/orderPricing";
	import OrderConfigurationSummary from "$lib/orders/OrderConfigurationSummary.svelte";
	import OrderModelCard from "$lib/orders/OrderModelCard.svelte";
	import OrderPaymentSummary from "$lib/orders/OrderPaymentSummary.svelte";
	import PackingVisualization from "$lib/orders/PackingVisualization.svelte";
	import { pickupAddress } from "$lib/shipping/addressOptions";
	import FileUpload from "../../routes/FileUpload.svelte";
	import OrderStatusBar from "../../routes/dashboard/OrderStatusBar.svelte";

	type Viewer = "customer" | "admin";
	type ActionFormResult = {
		success?: boolean;
		error?: string;
		message?: string;
		warning?: string;
		status?: string;
		quotePublicId?: string;
		modelId?: string;
	} | null;

	type ModelFile = {
		id: string;
		originalFileName: string;
		volumeMm3: number;
		analysisJson?: string | null;
	};

	type OrderRevision = {
		id: number;
		createdAt: Date;
		message?: string | null;
		file: ModelFile;
		uploadedBy?: {
			name?: string | null;
			email?: string | null;
		} | null;
	};

	type OrderDetail = {
		id: number;
		publicId: string;
		createdAt: Date;
		status: string | null;
		adminStatusMessage?: string | null;
		invoiceStatus?: string | null;
		waveEstimateId?: string | null;
		waveEstimateViewUrl?: string | null;
		waveInvoiceId?: string | null;
		waveInvoiceViewUrl?: string | null;
		fulfillmentMethod?: "delivery" | "pickup" | null;
		shippingName?: string | null;
		shippingPhone?: string | null;
		shippingEmail?: string | null;
		shippingAddressLine1?: string | null;
		shippingAddressLine2?: string | null;
		shippingCityLocality?: string | null;
		shippingStateProvince?: string | null;
		shippingPostalCode?: string | null;
		shippingCountryCode?: string | null;
		shippingCarrier?: string | null;
		shippingServiceLevel?: string | null;
		shippingRateToken?: string | null;
		shippingSubtotalCents?: number | null;
		subtotalAmount?: number | null;
		shippingAmount?: number | null;
		taxAmount?: number | null;
		taxRate?: number | null;
		totalAmount?: number | null;
		taxProvince?: string | null;
		shippingCurrency?: string | null;
		shippingEstimatedDays?: number | null;
		shippingArrivesBy?: string | null;
		shippingSelectedAt?: Date | null;
		pricingMode?: string | null;
		materialSubtotalCents?: number | null;
		productionSubtotalCents?: number | null;
		feesSubtotalCents?: number | null;
		totalCents?: number | null;
		pricedAt?: Date | null;
		completionPhotoPath?: string | null;
		completionPhotoOriginalName?: string | null;
		completionPhotoContentType?: string | null;
		completionPhotoUploadedAt?: Date | null;
		currentRevisionId?: number | null;
		approvedRevisionId?: number | null;
		currentRevision?: OrderRevision | null;
		approvedRevision?: OrderRevision | null;
		revisions?: OrderRevision[];
		activeModel?: ModelFile;
		user?: {
			name?: string | null;
			email?: string | null;
		} | null;
		sliceMetrics?: {
			estimatedPrintTimeSeconds?: number | null;
			filamentUsedGrams?: number | null;
		} | null;
		quote: {
			publicId: string;
			status: string;
			unit: Unit;
			material: MaterialKey;
			finish?: string | null;
			infill?: number | null;
			quantity: number;
			notes?: string | null;
			model: {
				id: string;
				originalFileName: string;
				volumeMm3: number;
				analysisJson?: string | null;
			};
		};
	};

	type PackingDetails = {
		quantity: number;
		itemWeightGrams: number | null;
		totalWeightGrams: number | null;
		itemDimensionsMm: {
			widthMm: number;
			heightMm: number;
			depthMm: number;
		} | null;
		combinedItemDimensionsMm: {
			widthMm: number;
			heightMm: number;
			depthMm: number;
		} | null;
		bestOption: {
			box: {
				id: string;
				name?: string;
				widthMm: number;
				heightMm: number;
				depthMm: number;
				maxWeightGrams?: number;
			};
			fits: boolean;
			utilization: number;
			usableBoxDimensions: {
				width: number;
				height: number;
				depth: number;
			};
			estimatedPackingMaterialWeightGrams: number;
			totalPackedWeightGrams: number;
			packedItemCount: number;
			totalItemCount: number;
			combinedDimensions: {
				width: number;
				height: number;
				depth: number;
			} | null;
			placements: {
				itemId: string;
				quantityIndex: number;
				position: readonly [number, number, number];
				dimension: readonly [number, number, number];
				rotationType: number;
			}[];
		} | null;
		evaluations: {
			box: {
				id: string;
				name?: string;
				widthMm: number;
				heightMm: number;
				depthMm: number;
				maxWeightGrams?: number;
			};
			fits: boolean;
		}[];
		status: "ready" | "missing_dimensions" | "missing_weight";
	} | null;

	type AuditEvent = {
		id: number;
		createdAt: Date;
		eventName: string;
		actorType: "user" | "admin" | "system";
		actorUserId?: string | null;
		quoteId?: number | null;
		orderId?: number | null;
		modelId?: string | null;
		invoiceId?: string | null;
		severity: "info" | "warning" | "error";
		message: string;
		requestId?: string | null;
		order?: {
			publicId: string;
		} | null;
		quote?: {
			publicId: string;
		} | null;
		actorUser?: {
			id: string;
			name?: string | null;
			email?: string | null;
		} | null;
	};

	type AuditRelatedItem = {
		label: string;
		title: string;
	};

	type AuditTechnicalDetail = {
		label: string;
		value: string;
	};

	type ShippingAddress = {
		name: string;
		address_line_1: string;
		address_line_2?: string;
		city_locality: string;
		state_province: string;
		postal_code: string;
		country_code: "CA";
		phone?: string;
		email?: string;
	};

	type ShippingParcel = {
		length: number;
		width: number;
		height: number;
		weight: number;
		distance_unit: "cm";
		mass_unit: "kg";
	};

	type ShippingRate = {
		objectId: string;
		provider: string;
		amount: string;
		currency: string;
		servicelevel: {
			name?: string;
		};
		estimatedDays?: number;
		arrivesBy?: string;
	};

	type ShippingRatesResponse = {
		success: boolean;
		error?: string;
		result?: {
			rates: ShippingRate[];
		};
	};

	type ShippingAddressValidationResponse = {
		success: boolean;
		error?: string;
		result?: {
			analysis: {
				validation_result: {
					value: string;
					reasons: { code?: string; description?: string }[];
				};
			};
			recommended_address?: {
				complete_address?: string;
			};
		};
	};

	interface Props {
		order: OrderDetail;
		materialConfig: MaterialConfig;
		auditEvents?: AuditEvent[];
		packingDetails?: PackingDetails;
		viewer: Viewer;
		showAdminLink?: boolean;
		form?: ActionFormResult;
	}

	let {
		order,
		materialConfig,
		auditEvents = [],
		packingDetails = null,
		viewer,
		showAdminLink = false,
		form = null,
	}: Props = $props();

	const materials = $derived(materialConfigToCatalog(materialConfig));
	const quote = $derived(order.quote);
	const model = $derived(order.activeModel ?? order.currentRevision?.file ?? quote.model);
	const orderStatus = $derived(order.status ?? "pending");
	const isCancelled = $derived(orderStatus === "cancelled");
	const isComplete = $derived(orderStatus === "complete");
	const isReviewWorkflowStatus = $derived(
		orderStatus === "pending_review" || orderStatus === "changes_requested"
	);
	const hasInvoiceLink = $derived(Boolean(order.waveInvoiceViewUrl));
	const requiresPayment = $derived(Boolean(order.pricedAt) && !isInvoicePaid(order.invoiceStatus));
	const hasLockedRevision = $derived(
		Boolean(order.pricedAt || order.waveInvoiceId || order.approvedRevisionId)
	);
	const displayStatus = $derived(
		getDisplayOrderStatus(orderStatus, order.invoiceStatus, hasInvoiceLink, requiresPayment)
	);
	const allowedTransitions = $derived(getAllowedOrderStatusTransitions(orderStatus));
	const orderCreatedAt = $derived(formatOrderDate(order.createdAt));
	const paymentPaid = $derived(isInvoicePaid(order.invoiceStatus));
	const isAdminView = $derived(viewer === "admin");
	const canCreateInvoiceFromOrder = $derived(
		!isAdminView && !isCancelled && requiresPayment && !hasInvoiceLink
	);
	const showStatusCard = $derived(!isAdminView || !isReviewWorkflowStatus);
	const showStatusCardAtTop = $derived(showStatusCard && paymentPaid);
	const showStatusCardBelowFulfillment = $derived(showStatusCard && !paymentPaid);
	const infill = $derived(quote.infill ?? 100);
	const modelDownloadLink = $derived(resolve("/api/files/[filename]", { filename: model.id }));
	const fulfillmentMethod = $derived(order.fulfillmentMethod ?? "delivery");
	const isDeliveryOrder = $derived(fulfillmentMethod === "delivery");
	const materialTitle = $derived(materials[quote.material]?.title ?? quote.material);
	const displayStatusLabel = $derived.by(() => {
		if (displayStatus === "complete" && isDeliveryOrder) {
			return "Delivered";
		}

		return getDisplayOrderStatusLabelForFulfillment(displayStatus, fulfillmentMethod);
	});
	const shippingAddressLines = $derived.by(() => {
		const localityLine = [
			order.shippingCityLocality,
			order.shippingStateProvince,
			order.shippingPostalCode,
		]
			.filter(Boolean)
			.join(", ");

		return [
			order.shippingName,
			order.shippingAddressLine1,
			order.shippingAddressLine2,
			localityLine,
			order.shippingCountryCode,
		].filter((value): value is string => Boolean(value?.trim()));
	});
	const hasShippingAddress = $derived(shippingAddressLines.length > 0);
	const adminShippingAddressPayload = $derived.by(() => {
		if (!isDeliveryOrder) {
			return null;
		}

		const name = order.shippingName?.trim();
		const addressLine1 = order.shippingAddressLine1?.trim();
		const city = order.shippingCityLocality?.trim();
		const province = order.shippingStateProvince?.trim();
		const postalCode = order.shippingPostalCode?.trim();
		const countryCode = order.shippingCountryCode?.trim().toUpperCase();

		if (!name || !addressLine1 || !city || !province || !postalCode || countryCode !== "CA") {
			return null;
		}

		return {
			name,
			address_line_1: addressLine1,
			address_line_2: order.shippingAddressLine2?.trim() || undefined,
			city_locality: city,
			state_province: province,
			postal_code: postalCode,
			country_code: "CA" as const,
			phone: order.shippingPhone?.trim() || undefined,
			email: order.shippingEmail?.trim() || undefined,
		} satisfies ShippingAddress;
	});
	const adminShippingParcel = $derived.by(() => {
		const bestOption = packingDetails?.bestOption;
		if (!bestOption) {
			return null;
		}

		return {
			length: Number((bestOption.box.widthMm / 10).toFixed(1)),
			width: Number((bestOption.box.depthMm / 10).toFixed(1)),
			height: Number((bestOption.box.heightMm / 10).toFixed(1)),
			weight: Number((bestOption.totalPackedWeightGrams / 1000).toFixed(2)),
			distance_unit: "cm" as const,
			mass_unit: "kg" as const,
		} satisfies ShippingParcel;
	});
	const adminShippingLookupSignature = $derived.by(() => {
		if (!adminShippingAddressPayload || !adminShippingParcel) {
			return "";
		}

		return JSON.stringify({
			address_to: adminShippingAddressPayload,
			parcel: adminShippingParcel,
		});
	});
	const orderPricing = $derived(
		getOrderPricing({
			pricingMode: order.pricingMode,
			materialSubtotalCents: order.materialSubtotalCents,
			productionSubtotalCents: order.productionSubtotalCents,
			feesSubtotalCents: order.feesSubtotalCents,
			totalCents: order.totalCents,
			totalAmount: order.totalAmount,
			quote: {
				...quote,
				infill,
				model,
			},
		})
	);
	const adminStatusMessage = $derived(order.adminStatusMessage?.trim() ?? "");
	const revisions = $derived(order.revisions ?? []);
	const isRevisionUploadInProgress = $derived(
		!isAdminView &&
			orderStatus === "changes_requested" &&
			(quote.status === "uploaded" || quote.status === "slicing")
	);
	const canUploadRevision = $derived(
		!isAdminView &&
			!hasLockedRevision &&
			orderStatus === "changes_requested" &&
			!isRevisionUploadInProgress
	);
	const approvedRevisionId = $derived(order.approvedRevisionId ?? null);
	const adminAuditEvents = $derived(auditEvents);
	const canApproveReview = $derived(allowedTransitions.includes("pending"));
	const canRequestChanges = $derived(allowedTransitions.includes("changes_requested"));
	const canCancelOrder = $derived(allowedTransitions.includes("cancelled"));
	const canMarkPrinted = $derived(allowedTransitions.includes("printed"));
	const canMarkPickup = $derived(allowedTransitions.includes("pickup"));
	const canMarkComplete = $derived(allowedTransitions.includes("complete"));
	const readyForHandoffLabel = $derived(isDeliveryOrder ? "Mark as Shipped" : "Ready for Pickup");
	const packingBoxLabel = $derived(
		packingDetails?.bestOption?.box.name ?? packingDetails?.bestOption?.box.id ?? null
	);
	const packingPlacements = $derived(packingDetails?.bestOption?.placements ?? []);
	let manualTotal = $state("");
	let manualShippingCost = $state("");
	let shippingPricingMode = $state<"manual" | "shippo">("manual");
	let selectedShippingRateObjectId = $state("");
	let shippoRatesResponse = $state<ShippingRatesResponse | null>(null);
	let isLoadingShippoRates = $state(false);
	let isValidatingShippoAddress = $state(false);
	let shippoAddressError = $state("");
	let shippoRatesError = $state("");
	let shippoLookupSerial = 0;
	let lastShippoLookupSignature = $state("");
	let reviewMessage = $state("");
	let uploadedRevisionModelId = $state("");
	let uploadedRevisionFileName = $state("");
	let uploadedRevisionError = $state("");
	let revisionUploadPhase = $state<"idle" | "slicing" | "error">("idle");
	let revisionUploadMessage = $state("");
	let revisionUploadPollTimer: ReturnType<typeof setTimeout> | null = $state(null);
	let latestRevisionUploadRequestKey = $state("");
	let isPackingExpanded = $state(false);
	let isRevisionHistoryExpanded = $state(false);
	let isTimelineExpanded = $state(false);
	let activeReviewModal = $state<
		"approve" | "changes_requested" | "cancelled" | "complete" | "revision_history" | null
	>(null);
	let reviewDialog: HTMLDialogElement | null = $state(null);
	let completionPhotoName = $state("");

	function getManualTotalValue() {
		return order.totalCents != null ? centsToDollars(order.totalCents).toFixed(2) : "";
	}

	function getManualShippingCostValue() {
		return order.shippingSubtotalCents != null
			? centsToDollars(order.shippingSubtotalCents).toFixed(2)
			: "";
	}

	function formatShippingRateCurrency(amount: string, currency: string) {
		const value = Number(amount);
		if (!Number.isFinite(value)) {
			return `${amount} ${currency}`;
		}

		return new Intl.NumberFormat("en-CA", {
			style: "currency",
			currency,
		}).format(value);
	}

	function formatTransitTime(rate: ShippingRate) {
		if (rate.estimatedDays != null) {
			return `${rate.estimatedDays} business day${rate.estimatedDays === 1 ? "" : "s"}`;
		}

		return "Transit time unavailable";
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

	async function loadShippoRates(force = false) {
		if (!adminShippingLookupSignature || !adminShippingAddressPayload || !adminShippingParcel) {
			return;
		}

		if (!force && lastShippoLookupSignature === adminShippingLookupSignature) {
			return;
		}

		shippoLookupSerial += 1;
		const requestSerial = shippoLookupSerial;
		isLoadingShippoRates = true;
		isValidatingShippoAddress = true;
		shippoAddressError = "";
		shippoRatesError = "";

		try {
			const validationResponse = await fetch("/api/shipping/address-validation", {
				method: "POST",
				headers: {
					"content-type": "application/json",
				},
				body: JSON.stringify(adminShippingAddressPayload),
			});
			const validationResult =
				(await validationResponse.json()) as ShippingAddressValidationResponse;

			if (requestSerial !== shippoLookupSerial) {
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

			isValidatingShippoAddress = false;

			const ratesResponse = await fetch("/api/shipping/rates", {
				method: "POST",
				headers: {
					"content-type": "application/json",
				},
				body: JSON.stringify({
					address_from: pickupAddress,
					address_to: adminShippingAddressPayload,
					parcel: adminShippingParcel,
				}),
			});
			const ratesResult = (await ratesResponse.json()) as ShippingRatesResponse;

			if (requestSerial !== shippoLookupSerial) {
				return;
			}

			if (!ratesResponse.ok || !ratesResult.success) {
				throw new Error(ratesResult.error ?? "Shipping rates are unavailable right now.");
			}

			shippoRatesResponse = ratesResult;
			lastShippoLookupSignature = adminShippingLookupSignature;

			const matchingSavedRate = ratesResult.result?.rates.find(
				(rate) => rate.objectId === order.shippingRateToken
			);
			if (matchingSavedRate) {
				selectedShippingRateObjectId = matchingSavedRate.objectId;
			} else if (
				selectedShippingRateObjectId &&
				!(ratesResult.result?.rates ?? []).some(
					(rate) => rate.objectId === selectedShippingRateObjectId
				)
			) {
				selectedShippingRateObjectId = "";
			}
		} catch (error) {
			if (requestSerial !== shippoLookupSerial) {
				return;
			}

			shippoRatesResponse = null;
			const message =
				error instanceof Error ? error.message : "Shipping rates are unavailable right now.";

			if (isValidatingShippoAddress) {
				shippoAddressError = message;
			} else {
				shippoRatesError = message;
			}

			lastShippoLookupSignature = adminShippingLookupSignature;
		} finally {
			if (requestSerial === shippoLookupSerial) {
				isValidatingShippoAddress = false;
				isLoadingShippoRates = false;
			}
		}
	}

	function openReviewModal(
		modal: "approve" | "changes_requested" | "cancelled" | "complete" | "revision_history"
	) {
		if (modal !== "revision_history") {
			manualTotal = getManualTotalValue();
			manualShippingCost = getManualShippingCostValue();
			shippingPricingMode =
				isDeliveryOrder && Boolean(order.shippingRateToken) ? "shippo" : "manual";
			selectedShippingRateObjectId = order.shippingRateToken ?? "";
			reviewMessage = adminStatusMessage;
		}
		if (modal === "complete") {
			completionPhotoName = "";
		}
		activeReviewModal = modal;
		if (modal === "approve" && isDeliveryOrder) {
			void loadShippoRates();
		}
	}

	function closeReviewModal() {
		if (reviewDialog?.open) {
			reviewDialog.close();
			return;
		}

		activeReviewModal = null;
	}

	function handleReviewDialogClick(event: MouseEvent) {
		if (event.target === event.currentTarget) {
			reviewDialog?.close();
		}
	}

	function handleReviewSubmit(event: SubmitEvent) {
		const form = event.currentTarget;
		if (!(form instanceof HTMLFormElement)) return;
		if (!form.checkValidity()) return;
		if (activeReviewModal === "approve" && isDeliveryOrder && shippingPricingMode === "shippo") {
			if (isValidatingShippoAddress || isLoadingShippoRates || !selectedShippingRateObjectId) {
				event.preventDefault();
				return;
			}
		}
		closeReviewModal();
	}

	function handleCompletionPhotoChange(event: Event) {
		const input = event.currentTarget;
		if (!(input instanceof HTMLInputElement)) return;
		completionPhotoName = input.files?.[0]?.name ?? "";
	}

	function handleRevisionUploadFinish({
		response,
		file,
	}: {
		response: {
			success?: boolean;
			modelId?: string;
			contentHash?: string;
			originalName?: string;
		};
		file: File;
	}) {
		clearRevisionUploadPoll();

		if (!response?.success || !response.modelId || !response.contentHash) {
			uploadedRevisionModelId = "";
			uploadedRevisionFileName = "";
			revisionUploadPhase = "error";
			revisionUploadMessage = "";
			uploadedRevisionError =
				"Unable to process file. Make sure it is a valid STL, OBJ, STEP, STP, or 3MF file.";
			return;
		}

		cacheModelFile({
			modelId: response.modelId,
			contentHash: response.contentHash,
			file,
			originalFileName: response.originalName ?? file.name,
		}).catch(() => {
			console.error("Unable to save revision file in IndexedDB");
		});

		uploadedRevisionModelId = response.modelId;
		uploadedRevisionFileName = file.name;
		uploadedRevisionError = "";
		revisionUploadPhase = "idle";
		revisionUploadMessage = "";
	}

	async function pollRevisionUploadStatus(quotePublicId: string, requestKey: string) {
		if (!quotePublicId || latestRevisionUploadRequestKey !== requestKey) {
			return;
		}

		try {
			const response = await fetch(`/quote/${quotePublicId}/status`);
			const data = (await response.json()) as {
				success?: boolean;
				error?: string;
				status?: string;
				progressLabel?: string;
				errorMessage?: string | null;
				reviewMessage?: string | null;
			};

			if (latestRevisionUploadRequestKey !== requestKey) {
				return;
			}

			if (!response.ok || !data.success) {
				throw new Error(data.error ?? "Unable to check revision slicing status.");
			}

			if (data.status === "quoted") {
				window.location.reload();
				return;
			}

			if (data.status === "needs_review" || data.status === "failed") {
				clearRevisionUploadPoll();
				revisionUploadPhase = "error";
				revisionUploadMessage = "";
				uploadedRevisionModelId = "";
				uploadedRevisionFileName = "";
				uploadedRevisionError =
					data.errorMessage ??
					data.reviewMessage ??
					"We couldn't slice that revised file. Please export another version and try again.";
				return;
			}

			revisionUploadPhase = "slicing";
			revisionUploadMessage =
				data.progressLabel ?? "Checking whether the revised file can be sliced.";
			scheduleRevisionUploadPoll(quotePublicId, requestKey);
		} catch (error) {
			if (latestRevisionUploadRequestKey !== requestKey) {
				return;
			}

			clearRevisionUploadPoll();
			revisionUploadPhase = "error";
			revisionUploadMessage = "";
			uploadedRevisionError =
				error instanceof Error
					? error.message
					: "Unable to check revision slicing status right now.";
		}
	}

	function scheduleRevisionUploadPoll(quotePublicId: string, requestKey: string) {
		clearRevisionUploadPoll();
		revisionUploadPollTimer = setTimeout(() => {
			void pollRevisionUploadStatus(quotePublicId, requestKey);
		}, 1_500);
	}

	function clearRevisionUploadPoll() {
		if (revisionUploadPollTimer) {
			clearTimeout(revisionUploadPollTimer);
			revisionUploadPollTimer = null;
		}
	}

	function enhanceRevisionUpload() {
		return async ({
			result,
			update,
		}: {
			result: {
				type: "success" | "failure" | "redirect" | "error";
				data?: ActionFormResult;
			};
			update: (options?: { reset?: boolean; invalidateAll?: boolean }) => Promise<void>;
		}) => {
			await update({ reset: false, invalidateAll: false });

			if (result.type !== "success" || !result.data?.success || !result.data.quotePublicId) {
				return;
			}

			const requestKey = `${result.data.quotePublicId}:${Date.now()}`;
			latestRevisionUploadRequestKey = requestKey;
			revisionUploadPhase = "slicing";
			revisionUploadMessage =
				result.data.message ?? "Revised file uploaded. Checking whether it can be sliced now.";
			uploadedRevisionError = "";
			void pollRevisionUploadStatus(result.data.quotePublicId, requestKey);
		};
	}

	onDestroy(() => {
		clearRevisionUploadPoll();
	});

	function formatAuditTimestamp(value: Date) {
		const date = new Date(value);
		const datePart = date.toLocaleDateString("en-US", {
			month: "short",
			day: "numeric",
			year: "numeric",
		});
		const timePart = date.toLocaleTimeString("en-US", {
			hour: "numeric",
			minute: "2-digit",
		});

		return `${datePart} at ${timePart}`;
	}

	function getAuditLabel(eventName: string) {
		const mappedLabels: Record<string, string> = {
			"invoice.marked_paid": "Invoice marked paid",
			"invoice.sent": "Invoice sent",
			"quote.submitted": "Quote submitted",
			"quote.approved": "Quote approved",
			"model.analysis.failed": "Model analysis failed",
			"admin.changes_requested": "Changes requested",
		};

		if (mappedLabels[eventName]) {
			return mappedLabels[eventName];
		}

		return eventName
			.replaceAll(".", " ")
			.replaceAll("_", " ")
			.replace(/\s+/g, " ")
			.trim()
			.toLowerCase()
			.replace(/^\S/, (match) => match.toUpperCase());
	}

	function getAuditActor(event: AuditEvent) {
		if (event.actorType === "system") {
			return "System";
		}

		const name =
			event.actorUser?.name?.trim() || event.actorUser?.email?.trim() || event.actorUserId;
		if (!name) {
			return event.actorType === "admin" ? "Admin" : "User";
		}

		return event.actorType === "admin" ? `${name} (Admin)` : name;
	}

	function compactAuditId(value: string, prefix = "") {
		const trimmed = value.trim();
		if (trimmed.length <= 14) {
			return prefix ? `${prefix} ${trimmed}` : trimmed;
		}

		const compactValue = `${trimmed.slice(0, 6)}…${trimmed.slice(-5)}`;
		return prefix ? `${prefix} ${compactValue}` : compactValue;
	}

	function normalizeAuditText(value: string) {
		return value
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, " ")
			.trim();
	}

	function getAuditSummary(event: AuditEvent) {
		const message = event.message?.trim();
		if (!message) return null;

		const normalizedMessage = normalizeAuditText(message);
		const normalizedTitle = normalizeAuditText(getAuditLabel(event.eventName));

		if (
			normalizedMessage === normalizedTitle ||
			normalizedMessage.includes(normalizedTitle) ||
			normalizedTitle.includes(normalizedMessage)
		) {
			return null;
		}

		return message;
	}

	function getAuditMeta(event: AuditEvent) {
		return `${getAuditActor(event)} · ${formatAuditTimestamp(event.createdAt)}`;
	}

	function formatPrintTime(seconds: number | null | undefined) {
		if (seconds == null || seconds <= 0) {
			return "Unavailable";
		}

		const hours = Math.floor(seconds / 3600);
		const minutes = Math.round((seconds % 3600) / 60);

		if (hours <= 0) {
			return `${minutes} min`;
		}

		if (minutes <= 0) {
			return `${hours} hr`;
		}

		return `${hours} hr ${minutes} min`;
	}

	function formatFilamentUsage(grams: number | null | undefined) {
		if (grams == null || grams <= 0) {
			return "Unavailable";
		}

		return `${Math.round(grams)} g`;
	}

	function formatMillimeters(value: number | null | undefined) {
		if (value == null || value <= 0) {
			return "Unavailable";
		}

		return `${Math.round(value).toLocaleString()} mm`;
	}

	function formatGrams(value: number | null | undefined) {
		if (value == null || value <= 0) {
			return "Unavailable";
		}

		return `${Math.round(value).toLocaleString()} g`;
	}

	function formatPercent(value: number | null | undefined) {
		if (value == null || value < 0) {
			return "Unavailable";
		}

		return `${new Intl.NumberFormat("en-CA", {
			maximumFractionDigits: 3,
			minimumFractionDigits: 0,
		}).format(value * 100)}%`;
	}

	function formatShippingMoney(
		cents: number | null | undefined,
		currency: string | null | undefined
	) {
		if (cents == null || cents < 0 || !currency) {
			return "TBD";
		}

		return new Intl.NumberFormat("en-CA", {
			style: "currency",
			currency,
		}).format(cents / 100);
	}

	const paymentTaxLabel = $derived(
		order.taxRate != null && order.taxRate > 0 ? `Tax (${formatPercent(order.taxRate)})` : "Tax"
	);

	function getAuditSeveritySymbol(severity: AuditEvent["severity"]) {
		if (severity === "warning") return "!";
		if (severity === "error") return "×";
		return "✓";
	}

	function getAuditRelatedItems(event: AuditEvent) {
		return [
			event.order
				? { label: `Order ${event.order.publicId}`, title: `Order ${event.order.publicId}` }
				: null,
			event.quote
				? { label: `Quote ${event.quote.publicId}`, title: `Quote ${event.quote.publicId}` }
				: null,
			event.modelId
				? {
						label: `Model ${compactAuditId(event.modelId)}`,
						title: `Model ${event.modelId}`,
					}
				: null,
			event.invoiceId
				? {
						label: `Invoice ${compactAuditId(event.invoiceId)}`,
						title: `Invoice ${event.invoiceId}`,
					}
				: null,
		].filter((value): value is AuditRelatedItem => Boolean(value));
	}

	function getAuditTechnicalDetails(event: AuditEvent) {
		return [
			{ label: "Event", value: event.eventName },
			event.invoiceId ? { label: "Invoice ID", value: event.invoiceId } : null,
			event.modelId ? { label: "Model ID", value: event.modelId } : null,
			event.requestId ? { label: "Request ID", value: event.requestId } : null,
		].filter((value): value is AuditTechnicalDetail => Boolean(value));
	}

	$effect(() => {
		if (!reviewDialog) return;

		if (activeReviewModal) {
			if (!reviewDialog.open) {
				reviewDialog.showModal();
			}
		} else if (reviewDialog.open) {
			reviewDialog.close();
		}
	});

	$effect(() => {
		if (!isAdminView) return;

		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = activeReviewModal ? "hidden" : "";

		return () => {
			document.body.style.overflow = previousOverflow;
		};
	});

	$effect(() => {
		if (!isRevisionUploadInProgress || revisionUploadPhase === "slicing") {
			return;
		}

		const requestKey = `${quote.publicId}:${Date.now()}`;
		latestRevisionUploadRequestKey = requestKey;
		revisionUploadPhase = "slicing";
		revisionUploadMessage =
			quote.status === "uploaded"
				? "Preparing your revised file for slicing."
				: "Slicing your revised file now.";
		void pollRevisionUploadStatus(quote.publicId, requestKey);
	});
</script>

{#snippet revisionHistoryContent()}
	{#if revisions.length === 0}
		<p class="empty-state modal-empty-state">No revisions recorded yet.</p>
	{:else}
		<div class="revision-list modal-revision-list">
			{#each revisions as revision, index (revision.id)}
				<div class="revision-row">
					<div class="revision-row-head">
						<div>
							<strong>Rev {index + 1}</strong>
							<p>{revision.file.originalFileName}</p>
						</div>
						<div class="revision-badges">
							{#if order.currentRevisionId === revision.id}
								<span class="revision-badge current">Current</span>
							{/if}
							{#if approvedRevisionId === revision.id}
								<span class="revision-badge approved">Approved</span>
							{/if}
						</div>
					</div>
					<p class="revision-meta">
						{formatOrderDate(revision.createdAt)}
						{#if revision.uploadedBy?.name}
							· Uploaded by {revision.uploadedBy.name}
						{/if}
					</p>
					{#if revision.message}
						<p class="revision-note">{revision.message}</p>
					{/if}
					<a
						href={resolve("/api/files/[filename]", { filename: revision.file.id })}
						download={revision.file.id}
						class="revision-link"
					>
						Download Revision
					</a>
				</div>
			{/each}
		</div>
	{/if}
{/snippet}

<section class="page full-bleed">
	<div class="shell">
		<header class="page-header" class:admin={isAdminView}>
			<a href={isAdminView ? "/admin" : "/dashboard"} class="back-link">
				{isAdminView ? "← Back to Order Queue" : "← Back to Dashboard"}
			</a>
			<div class="header-main">
				<div>
					<!-- <p class="section-kicker">{isAdminView ? "Order Management" : "Your Order"}</p> -->
					<h1>Order {order.publicId}</h1>
					<p class="header-meta">Created {orderCreatedAt}</p>
				</div>
				<div class="status-badge" data-status={displayStatus}>
					{displayStatusLabel}
				</div>
			</div>
		</header>

		<div class="layout">
			<div class="main-content">
				<OrderModelCard
					modelId={model.id}
					originalFileName={model.originalFileName}
					quantity={quote.quantity}
					downloadLink={modelDownloadLink}
					downloadFilename={model.originalFileName}
				/>

				<OrderConfigurationSummary
					unit={quote.unit}
					{materialTitle}
					finish={quote.finish}
					quantity={quote.quantity}
					customerNotes={quote.notes}
					modelVolumeMm3={model.volumeMm3}
					modelAnalysisJson={model.analysisJson}
					estimatedPrintTime={isAdminView
						? formatPrintTime(order.sliceMetrics?.estimatedPrintTimeSeconds)
						: null}
					filamentUsage={isAdminView
						? formatFilamentUsage(order.sliceMetrics?.filamentUsedGrams)
						: null}
				/>

				{#if isAdminView}
					<details class="card packing-card collapsible-card" bind:open={isPackingExpanded}>
						<summary class="card-header">
							<div>
								<h3>Packing</h3>
								<p class="card-subtitle">
									{isPackingExpanded
										? "Review the current packing configuration."
										: "Review the current packing configuration."}
								</p>
							</div>
							<span class="summary-chev" aria-hidden="true"><ChevronDownIcon /></span>
						</summary>
						<div class="card-body">
							{#if !packingDetails}
								<p class="empty-state">Packing details are unavailable for this order.</p>
							{:else}
								<div class="summary-list">
									<div class="summary-row">
										<span>Quantity</span>
										<strong>x{packingDetails.quantity}</strong>
									</div>
									<div class="summary-row">
										<span>Per-part weight</span>
										<strong>{formatGrams(packingDetails.itemWeightGrams)}</strong>
									</div>
									<div class="summary-row">
										<span>Combined part weight</span>
										<strong>{formatGrams(packingDetails.totalWeightGrams)}</strong>
									</div>
									<div class="summary-row">
										<span>Part size</span>
										<strong>
											{packingDetails.itemDimensionsMm
												? `${formatMillimeters(packingDetails.itemDimensionsMm.widthMm)} × ${formatMillimeters(packingDetails.itemDimensionsMm.heightMm)} × ${formatMillimeters(packingDetails.itemDimensionsMm.depthMm)}`
												: "Unavailable"}
										</strong>
									</div>
									<div class="summary-row">
										<span>Combined part size (padded)</span>
										<strong>
											{packingDetails.combinedItemDimensionsMm
												? `${formatMillimeters(packingDetails.combinedItemDimensionsMm.widthMm)} × ${formatMillimeters(packingDetails.combinedItemDimensionsMm.heightMm)} × ${formatMillimeters(packingDetails.combinedItemDimensionsMm.depthMm)}`
												: "Unavailable"}
										</strong>
									</div>
								</div>

								{#if packingDetails.status === "missing_dimensions"}
									<p class="review-note packing-note">
										Packing can’t be calculated yet because model dimensions are unavailable.
									</p>
								{:else if packingDetails.status === "missing_weight"}
									<p class="review-note packing-note">
										Packing can’t be calculated yet because slicer filament weight is unavailable.
									</p>
								{:else if packingDetails.bestOption}
									<hr class="packing-divider" />
									<div class="packing-visualization-panel">
										<!-- <div class="packing-visualization-copy">
											<p class="packing-result-label">3D packing preview</p>
											<p class="packing-visualization-note">
												Each colored block shows one model bounding box placed inside the
												recommended carton.
											</p>
										</div> -->
										<PackingVisualization
											box={packingDetails.bestOption.box}
											usableBox={packingDetails.bestOption.usableBoxDimensions}
											placements={packingPlacements}
										/>
									</div>
									<div class="packing-result">
										<!-- <p class="packing-result-label">Recommended box</p> -->
										<p class="packing-result-name">{packingBoxLabel}</p>
										<p class="packing-result-meta">
											{formatMillimeters(packingDetails.bestOption.box.widthMm)} ×
											{formatMillimeters(packingDetails.bestOption.box.heightMm)} ×
											{formatMillimeters(packingDetails.bestOption.box.depthMm)}
										</p>
										<div class="summary-list compact-summary">
											<!-- <div class="summary-row">
												<span>Weight</span>
												<strong>{formatGrams(packingDetails.totalWeightGrams)}</strong>
											</div> -->
											<!-- <div class="summary-row">
												<span>Packing material</span>
												<strong>
													{formatGrams(
														packingDetails.bestOption.estimatedPackingMaterialWeightGrams
													)}
												</strong>
											</div> -->
											<div class="summary-row">
												<span>Estimated Packed Weight</span>
												<strong
													>{formatGrams(packingDetails.bestOption.totalPackedWeightGrams)}</strong
												>
											</div>
											<!-- <div class="summary-row">
												<span>Space filled</span>
												<strong>{formatPercent(packingDetails.bestOption.utilization)}</strong>
											</div> -->
										</div>
									</div>
								{:else}
									<p class="review-note packing-note">
										This order does not fit any single offered box with the current packing rules.
									</p>
									{#if packingDetails.evaluations.length > 0}
										<div class="packing-evaluations">
											<p class="packing-result-label">Checked boxes</p>
											<ul class="packing-box-list">
												{#each packingDetails.evaluations as evaluation (evaluation.box.id)}
													<li>
														<strong>{evaluation.box.name ?? evaluation.box.id}</strong>
														<span>{evaluation.fits ? "Fits" : "No fit"}</span>
													</li>
												{/each}
											</ul>
										</div>
									{/if}
								{/if}
							{/if}
						</div>
					</details>

					<details
						class="card revision-history-card collapsible-card"
						bind:open={isRevisionHistoryExpanded}
					>
						<summary class="card-header">
							<div>
								<h3>Revision History</h3>
								<p class="card-subtitle">
									Review every uploaded file and confirm which revision is current and approved.
								</p>
							</div>
							<span class="summary-chev" aria-hidden="true"><ChevronDownIcon /></span>
						</summary>
						<div class="card-body">
							{@render revisionHistoryContent()}
						</div>
					</details>

					<details class="card timeline-card collapsible-card" bind:open={isTimelineExpanded}>
						<summary class="card-header">
							<div>
								<h3>Activity Timeline</h3>
								<p class="card-subtitle">
									{isTimelineExpanded
										? "Review the activity for this order."
										: "Review the activity for this order."}
								</p>
							</div>
							<span class="summary-chev" aria-hidden="true"><ChevronDownIcon /></span>
						</summary>
						<div class="card-body">
							{#if adminAuditEvents.length === 0}
								<p class="empty-state">No audit events recorded yet.</p>
							{:else}
								<div class="timeline-list">
									{#each adminAuditEvents as auditEvent (auditEvent.id)}
										<article class="timeline-item" data-severity={auditEvent.severity}>
											<div class="timeline-marker" aria-hidden="true">
												<span class="timeline-dot"
													>{getAuditSeveritySymbol(auditEvent.severity)}</span
												>
											</div>
											<div class="timeline-item-body">
												<div class="timeline-title-row">
													<strong>{getAuditLabel(auditEvent.eventName)}</strong>
													{#if auditEvent.severity !== "info"}
														<span class="timeline-severity">{auditEvent.severity}</span>
													{/if}
												</div>
												<p class="timeline-meta">{getAuditMeta(auditEvent)}</p>
												{#if getAuditRelatedItems(auditEvent).length > 0}
													<div class="timeline-tags">
														{#each getAuditRelatedItems(auditEvent) as relatedItem (relatedItem.title)}
															<span class="timeline-tag" title={relatedItem.title}>
																{relatedItem.label}
															</span>
														{/each}
													</div>
												{/if}
												{#if getAuditSummary(auditEvent)}
													<p class="timeline-message">{getAuditSummary(auditEvent)}</p>
												{/if}
												{#if getAuditTechnicalDetails(auditEvent).length > 0}
													<details class="timeline-details">
														<summary>Technical details</summary>
														<div class="timeline-detail-list">
															{#each getAuditTechnicalDetails(auditEvent) as detail (detail.label)}
																<div class="timeline-detail-row">
																	<span>{detail.label}</span>
																	<code>{detail.value}</code>
																</div>
															{/each}
														</div>
													</details>
												{/if}
											</div>
										</article>
									{/each}
								</div>
							{/if}
						</div>
					</details>
				{/if}
			</div>

			<aside class="sidebar">
				{#if showStatusCardAtTop}
					<div class="card" class:workflow-card={isAdminView}>
						<div class="card-header">
							<div>
								<h3>Status</h3>
								<p class="card-subtitle">
									{isAdminView
										? "Use these actions to advance the order through the shop."
										: "We’ll update this page as your order moves through production."}
								</p>
							</div>
						</div>
						<div class="card-body">
							<OrderStatusBar
								status={orderStatus}
								invoiceStatus={order.invoiceStatus}
								{hasInvoiceLink}
								orderDate={order.createdAt}
								{fulfillmentMethod}
							/>

							{#if adminStatusMessage && (orderStatus === "changes_requested" || orderStatus === "cancelled")}
								<div class="review-message">
									<p class="review-message-label">
										{isAdminView ? "Customer message" : "Message from Protomass"}
									</p>
									<p class="review-note">{adminStatusMessage}</p>
								</div>
							{/if}

							{#if isAdminView}
								<div class="workflow-actions">
									<form method="POST" action="?/updateStatus" use:enhance>
										<input type="hidden" name="status" value="printed" />
										<button class="workflow-btn" disabled={!canMarkPrinted}>
											Mark as Printed
										</button>
									</form>
									<form method="POST" action="?/updateStatus" use:enhance>
										<input type="hidden" name="status" value="pickup" />
										<button class="workflow-btn primary" disabled={!canMarkPickup}>
											{readyForHandoffLabel}
										</button>
									</form>
									<button
										type="button"
										class="workflow-btn destructive"
										disabled={!canMarkComplete}
										onclick={() => openReviewModal("complete")}
									>
										Complete & Archive
									</button>
								</div>
							{/if}
						</div>

						{#if !isAdminView && showAdminLink}
							<div class="card-actions">
								<a
									href={resolve("/admin/orders/[id]", { id: order.publicId })}
									class="secondary-btn"
								>
									View Admin Order
								</a>
							</div>
						{/if}
					</div>
				{/if}

				{#if order.completionPhotoPath}
					<div class="card completion-photo-card">
						<div class="card-header">
							<div>
								<h3>Completion Photo</h3>
								<p class="card-subtitle">
									Reference photo saved when this order was marked complete.
								</p>
							</div>
						</div>
						<div class="card-body completion-photo-body">
							<img
								class="completion-photo-image"
								src={resolve("/api/orders/[id]/completion-photo", { id: order.publicId })}
								alt={order.completionPhotoOriginalName ||
									`Completion photo for order ${order.publicId}`}
								loading="lazy"
							/>
						</div>
					</div>
				{/if}

				{#if isReviewWorkflowStatus}
					<div class="card review-card">
						<div class="card-header">
							<div>
								<h3>Manual Review</h3>
								<p class="card-subtitle">
									{isAdminView
										? "Approve this order before it can enter the production workflow."
										: orderStatus === "changes_requested"
											? "We need a few updates before this order can move forward."
											: "Your order is being reviewed by our team. We'll send an email if changes are needed or when your order is approved."}
								</p>
							</div>
						</div>
						<div class="card-body">
							<div class="summary-list">
								<div class="summary-row">
									<span>Review status</span>
									<strong class="invoice-status">
										{orderStatus === "changes_requested" ? "Changes requested" : "Pending"}
									</strong>
								</div>
							</div>
							<!-- <p class="review-note">
								{isAdminView
									? orderStatus === "changes_requested"
										? "This order is waiting on customer updates before it can be approved and priced for production."
										: "This order has not been finalized yet, so there is no pricing breakdown to show. The final customer price will be set after manual review."
									: orderStatus === "changes_requested"
										? "Please check your email for the requested updates. Once those changes are addressed, we’ll continue the review."
										: "We'll send an email if changes are needed or when your order is approved."}
							</p> -->

							{#if adminStatusMessage}
								<div class="review-message">
									<p class="review-message-label">
										{isAdminView ? "Customer message" : "Message from Protomass"}
									</p>
									<p class="review-note">{adminStatusMessage}</p>
								</div>
							{/if}

							{#if isAdminView}
								<div class="workflow-actions review-actions">
									<button
										type="button"
										class="workflow-btn primary"
										disabled={!canApproveReview}
										onclick={() => openReviewModal("approve")}
									>
										Approve Review
									</button>
									<button
										type="button"
										class="workflow-btn"
										disabled={!canRequestChanges}
										onclick={() => openReviewModal("changes_requested")}
									>
										Request Changes
									</button>
									<button
										type="button"
										class="workflow-btn destructive"
										disabled={!canCancelOrder}
										onclick={() => openReviewModal("cancelled")}
									>
										Cancel Order
									</button>
								</div>
							{:else if isRevisionUploadInProgress}
								<div class="revision-upload-panel">
									<p class="form-message warning">
										{revisionUploadMessage ||
											"We’re checking whether your revised file can be sliced."}
									</p>
								</div>
							{:else if canUploadRevision}
								<div class="revision-upload-panel">
									{#if form?.error}
										<p class="form-message error">{form.error}</p>
									{:else if form?.success && form.message}
										<p class="form-message success">{form.message}</p>
									{/if}

									{#if form?.warning}
										<p class="form-message warning">{form.warning}</p>
									{/if}

									{#if revisionUploadMessage}
										<p
											class="form-message"
											class:warning={revisionUploadPhase === "slicing"}
											class:error={revisionUploadPhase === "error"}
											class:success={revisionUploadPhase === "idle"}
										>
											{revisionUploadMessage}
										</p>
									{/if}

									{#if uploadedRevisionError}
										<p class="form-message error">{uploadedRevisionError}</p>
									{/if}

									<div class="revision-upload-shell">
										<FileUpload
											resetAfterUpload={true}
											onUploadFinish={handleRevisionUploadFinish}
										/>
									</div>

									{#if uploadedRevisionFileName}
										<div class="review-message upload-summary">
											<p class="review-message-label">Uploaded Revision</p>
											<p class="review-note">{uploadedRevisionFileName}</p>
										</div>
									{/if}

									<form
										method="POST"
										action="?/uploadRevision"
										use:enhance={enhanceRevisionUpload}
										class="revision-upload-form"
									>
										<input type="hidden" name="uploadedModelId" value={uploadedRevisionModelId} />

										<div class="review-pricing">
											<label for="revision-message">Revision Note (Optional)</label>
											<textarea
												id="revision-message"
												name="message"
												rows="4"
												placeholder="What changed in this revision?"
											></textarea>
										</div>

										<button
											class="workflow-btn primary"
											disabled={!uploadedRevisionModelId || revisionUploadPhase === "slicing"}
										>
											Upload Revised File
										</button>
									</form>
								</div>
							{/if}
						</div>
					</div>
				{:else if isAdminView && !isCancelled}
					<div class="card">
						<div class="card-header" class:paid={paymentPaid}>
							<div>
								<h3>Payment</h3>
								<p class="card-subtitle">
									{paymentPaid
										? isComplete
											? "Payment has been received for this completed order."
											: "Payment has been received for this order."
										: hasInvoiceLink
											? "Review the invoice and payment status for this order."
											: "This order is priced and ready for invoice delivery."}
								</p>
							</div>
							<!-- <span class="card-header-pill">{paymentPaid ? "Paid in Full" : "Payment Due"}</span> -->
						</div>
						<div class="card-body">
							{#if canCreateInvoiceFromOrder && form?.error}
								<p class="form-message error">{form.error}</p>
							{/if}
							<OrderPaymentSummary
								total={orderPricing.total}
								printAmount={order.subtotalAmount != null
									? centsToDollars(order.subtotalAmount)
									: null}
								shippingAmount={order.shippingAmount != null
									? centsToDollars(order.shippingAmount)
									: null}
								showShippingAmount={isDeliveryOrder}
								taxAmount={order.taxAmount != null ? centsToDollars(order.taxAmount) : null}
								taxLabel={paymentTaxLabel}
								invoiceStatus={order.invoiceStatus}
								showInvoiceStatus={true}
								invoiceLink={order.waveInvoiceViewUrl}
								paymentAction={null}
								invoiceActionLabelOverride="View Invoice"
							/>
						</div>
					</div>
				{:else if !isAdminView && !isCancelled}
					<div class="card">
						<div class="card-header" class:paid={paymentPaid}>
							<div>
								<h3>Payment</h3>
								<p class="card-subtitle">
									{!requiresPayment
										? "We’re reviewing this order before it is ready for payment."
										: !hasInvoiceLink
											? "Your order is ready. We’re preparing your invoice now."
											: paymentPaid
												? isComplete
													? "Your payment has been received and this order is complete."
													: "Your payment has been received and your order is in progress."
												: "Your invoice is ready."}
								</p>
							</div>
						</div>
						<div class="card-body">
							<OrderPaymentSummary
								total={orderPricing.total}
								printAmount={order.subtotalAmount != null
									? centsToDollars(order.subtotalAmount)
									: null}
								shippingAmount={order.shippingAmount != null
									? centsToDollars(order.shippingAmount)
									: null}
								showShippingAmount={isDeliveryOrder}
								taxAmount={order.taxAmount != null ? centsToDollars(order.taxAmount) : null}
								taxLabel={paymentTaxLabel}
								invoiceStatus={order.invoiceStatus}
								invoiceLink={order.waveInvoiceViewUrl}
								paymentAction={canCreateInvoiceFromOrder ? "?/completePayment" : null}
								emphasizePaymentAction={requiresPayment}
							/>
						</div>
					</div>
				{/if}

				{#if showStatusCardBelowFulfillment}
					<div class="card" class:workflow-card={isAdminView}>
						<div class="card-header">
							<div>
								<h3>Status</h3>
								<p class="card-subtitle">
									{isAdminView
										? "Use these actions to advance the order through the shop."
										: "We’ll update this page as your order moves through production."}
								</p>
							</div>
						</div>
						<div class="card-body">
							<OrderStatusBar
								status={orderStatus}
								invoiceStatus={order.invoiceStatus}
								{hasInvoiceLink}
								orderDate={order.createdAt}
								{fulfillmentMethod}
							/>

							{#if adminStatusMessage && (orderStatus === "changes_requested" || orderStatus === "cancelled")}
								<div class="review-message">
									<p class="review-message-label">
										{isAdminView ? "Customer message" : "Message from Protomass"}
									</p>
									<p class="review-note">{adminStatusMessage}</p>
								</div>
							{/if}

							{#if isAdminView}
								<div class="workflow-actions">
									<form method="POST" action="?/updateStatus" use:enhance>
										<input type="hidden" name="status" value="printed" />
										<button class="workflow-btn" disabled={!canMarkPrinted}>
											Mark as Printed
										</button>
									</form>
									<form method="POST" action="?/updateStatus" use:enhance>
										<input type="hidden" name="status" value="pickup" />
										<button class="workflow-btn primary" disabled={!canMarkPickup}>
											{readyForHandoffLabel}
										</button>
									</form>
									<button
										type="button"
										class="workflow-btn destructive"
										disabled={!canMarkComplete}
										onclick={() => openReviewModal("complete")}
									>
										Complete & Archive
									</button>
								</div>
							{/if}
						</div>

						{#if !isAdminView && showAdminLink}
							<div class="card-actions">
								<a
									href={resolve("/admin/orders/[id]", { id: order.publicId })}
									class="secondary-btn"
								>
									View Admin Order
								</a>
							</div>
						{/if}
					</div>
				{/if}

				<div class="card">
					<div class="card-header">
						<div>
							<h3>{isDeliveryOrder ? "Delivery Details" : "Pickup Details"}</h3>
							<p class="card-subtitle">
								{isDeliveryOrder
									? "Review the saved delivery address for this order."
									: "This order is marked for local pickup."}
							</p>
						</div>
					</div>
					<div class="card-body">
						<div class="summary-list">
							<div class="summary-row">
								<span>Fulfillment</span>
								<strong>{isDeliveryOrder ? "Delivery" : "Pickup"}</strong>
							</div>
							{#if isDeliveryOrder}
								<div class="summary-row">
									<span>Shipping cost</span>
									<strong
										>{formatShippingMoney(
											order.shippingSubtotalCents,
											order.shippingCurrency
										)}</strong
									>
								</div>
								{#if order.shippingArrivesBy}
									<div class="summary-row">
										<span>Arrives by</span>
										<strong>{order.shippingArrivesBy}</strong>
									</div>
								{/if}
							{/if}
						</div>

						{#if isDeliveryOrder}
							<div class="fulfillment-block">
								<p class="review-message-label">Shipping Address</p>
								{#if hasShippingAddress}
									<address class="fulfillment-address">
										{#each shippingAddressLines as line (line)}
											<span>{line}</span>
										{/each}
									</address>
								{:else}
									<p class="review-note">No delivery address has been saved on this order yet.</p>
								{/if}

								{#if order.shippingPhone || order.shippingEmail}
									<div class="fulfillment-contact">
										{#if order.shippingPhone}
											<p><strong>Phone:</strong> {order.shippingPhone}</p>
										{/if}
										{#if order.shippingEmail}
											<p><strong>Email:</strong> {order.shippingEmail}</p>
										{/if}
									</div>
								{/if}

								{#if !order.shippingRateToken}
									<p class="review-note">
										Shipping has not been finalized yet. The delivery rate will be confirmed once
										review is complete.
									</p>
								{/if}
							</div>
						{:else}
							<p class="review-note">
								We’ll hold this order for local pickup once production is complete.
							</p>
						{/if}
					</div>
				</div>

				{#if isAdminView}
					<div class="card customer-card">
						<div class="card-header">
							<h3>Customer</h3>
						</div>
						<div class="card-body customer-card-body">
							<div class="customer-info">
								<div class="avatar">{order.user?.name?.[0] ?? "U"}</div>
								<div>
									<strong>{order.user?.name ?? "Unknown customer"}</strong>
									<p>{order.user?.email ?? "Email unavailable"}</p>
								</div>
							</div>
						</div>
						<div class="card-actions">
							<a href={resolve("/orders/[id]", { id: order.publicId })} class="secondary-btn">
								View Order As Customer
							</a>
						</div>
					</div>
				{/if}
			</aside>
		</div>
	</div>
</section>

{#if isAdminView}
	<dialog
		bind:this={reviewDialog}
		class="modal"
		onclick={handleReviewDialogClick}
		onclose={() => {
			activeReviewModal = null;
		}}
		oncancel={() => {
			activeReviewModal = null;
		}}
	>
		<div class="modal-content">
			{#if activeReviewModal === "approve"}
				<h3 id="review-modal-title">Approve Review</h3>
				<p>Set the print price before this order moves into invoicing and production.</p>
				<form
					method="POST"
					action="?/updateStatus"
					use:enhance
					onsubmit={handleReviewSubmit}
					class="review-modal-form"
				>
					<input type="hidden" name="status" value="pending" />
					<input type="hidden" name="shippingPricingMode" value={shippingPricingMode} />
					<input
						type="hidden"
						name="selectedShippingRateObjectId"
						value={selectedShippingRateObjectId}
					/>
					<div class="review-pricing">
						<label for="review-manual-total">Print Price</label>
						<input
							id="review-manual-total"
							name="manualTotal"
							bind:value={manualTotal}
							type="number"
							min="0.01"
							step="0.01"
							placeholder="0.00"
							required
						/>
						<p>
							Tax{isDeliveryOrder ? " and shipping" : ""} will be added to this price.
						</p>
						{#if isDeliveryOrder}
							<div class="shipping-pricing-mode">
								<button
									type="button"
									class:active={shippingPricingMode === "manual"}
									onclick={() => {
										shippingPricingMode = "manual";
									}}
								>
									Enter Shipping Manually
								</button>
								<button
									type="button"
									class:active={shippingPricingMode === "shippo"}
									disabled={!adminShippingAddressPayload || !adminShippingParcel}
									onclick={() => {
										shippingPricingMode = "shippo";
										void loadShippoRates();
									}}
								>
									Choose Shippo Rate
								</button>
							</div>

							{#if shippingPricingMode === "manual"}
								<label for="review-manual-shipping">Shipping Cost</label>
								<input
									id="review-manual-shipping"
									name="manualShippingCost"
									bind:value={manualShippingCost}
									type="number"
									min="0"
									step="0.01"
									placeholder="0.00"
									required={shippingPricingMode === "manual"}
								/>
							{:else}
								<div class="shippo-rate-panel">
									<div class="shippo-rate-panel-head">
										<div>
											<strong>Shippo Rates</strong>
											<!-- <p>Choose from every returned carrier option for this parcel.</p> -->
										</div>
										<button
											type="button"
											class="secondary refresh-rates"
											onclick={() => void loadShippoRates(true)}
										>
											Refresh
										</button>
									</div>

									{#if !adminShippingAddressPayload}
										<p class="form-message error">
											This order is missing a complete Canadian delivery address, so Shippo rates
											can’t be loaded yet.
										</p>
									{:else if !adminShippingParcel}
										<p class="form-message error">
											Parcel dimensions or weight are unavailable, so Shippo rates can’t be loaded
											yet.
										</p>
									{:else if isValidatingShippoAddress}
										<p class="form-message">Validating the delivery address...</p>
									{:else if isLoadingShippoRates}
										<p class="form-message">Loading shipping options from Shippo...</p>
									{:else if shippoAddressError}
										<p class="form-message error">{shippoAddressError}</p>
									{:else if shippoRatesError}
										<p class="form-message error">{shippoRatesError}</p>
									{:else if (shippoRatesResponse?.result?.rates?.length ?? 0) === 0}
										<p class="form-message">
											No Shippo rates are available for this delivery right now.
										</p>
									{:else}
										<div class="shippo-rate-list">
											{#each shippoRatesResponse?.result?.rates ?? [] as rate (rate.objectId)}
												<button
													type="button"
													class:selected-rate={selectedShippingRateObjectId === rate.objectId}
													class="shippo-rate-card"
													onclick={() => {
														selectedShippingRateObjectId = rate.objectId;
													}}
												>
													<div>
														<strong>{rate.servicelevel.name ?? "Service level unavailable"}</strong>
														<p>{rate.provider} · {formatTransitTime(rate)}</p>
														{#if rate.arrivesBy}
															<p>Arrives by {rate.arrivesBy}</p>
														{/if}
													</div>
													<strong>{formatShippingRateCurrency(rate.amount, rate.currency)}</strong>
												</button>
											{/each}
										</div>
									{/if}
								</div>
							{/if}
						{/if}
					</div>
					<div class="modal-actions">
						<button type="button" class="secondary" onclick={closeReviewModal}>Back</button>
						<button class="primary">Approve Review</button>
					</div>
				</form>
			{:else if activeReviewModal === "revision_history"}
				<h3 id="review-modal-title">Revision History</h3>
				{@render revisionHistoryContent()}
				<div class="modal-actions">
					<button type="button" class="secondary" onclick={closeReviewModal}>Close</button>
				</div>
			{:else if activeReviewModal === "changes_requested"}
				<h3 id="review-modal-title">Request Changes</h3>
				<p>Let the customer know what needs to be updated before this order can be approved.</p>
				<form
					method="POST"
					action="?/updateStatus"
					use:enhance
					onsubmit={handleReviewSubmit}
					class="review-modal-form"
				>
					<input type="hidden" name="status" value="changes_requested" />
					<div class="review-pricing">
						<label for="review-changes-message">Message to Customer</label>
						<textarea
							id="review-changes-message"
							name="adminStatusMessage"
							bind:value={reviewMessage}
							rows="5"
							placeholder="Explain what needs to change before this order can move forward."
							required
						></textarea>
					</div>
					<div class="modal-actions">
						<button type="button" class="secondary" onclick={closeReviewModal}>Back</button>
						<button class="primary">Send Change Request</button>
					</div>
				</form>
			{:else if activeReviewModal === "complete"}
				<h3 id="review-modal-title">Complete & Archive</h3>
				<p>Archive this order now, and optionally attach a finished-order photo for reference.</p>
				<form
					method="POST"
					action="?/updateStatus"
					enctype="multipart/form-data"
					use:enhance
					onsubmit={handleReviewSubmit}
					class="review-modal-form"
				>
					<input type="hidden" name="status" value="complete" />
					<div class="review-pricing">
						<label for="review-completion-photo">Order Photo (Optional)</label>
						<input
							id="review-completion-photo"
							name="completionPhoto"
							type="file"
							accept="image/png,image/jpeg,image/webp"
							onchange={handleCompletionPhotoChange}
						/>
						<p>Accepted formats: JPG, PNG, or WEBP up to 10 MB.</p>
						{#if completionPhotoName}
							<p class="form-message">{completionPhotoName}</p>
						{/if}
					</div>
					<div class="modal-actions">
						<button type="button" class="secondary" onclick={closeReviewModal}>Back</button>
						<button class="workflow-btn destructive modal-destructive">Complete & Archive</button>
					</div>
				</form>
			{:else if activeReviewModal === "cancelled"}
				<h3 id="review-modal-title">Cancel Order</h3>
				<p>Share a short message so the customer has context for the cancellation.</p>
				<form
					method="POST"
					action="?/updateStatus"
					use:enhance
					onsubmit={handleReviewSubmit}
					class="review-modal-form"
				>
					<input type="hidden" name="status" value="cancelled" />
					<div class="review-pricing">
						<label for="review-cancel-message">Message to Customer</label>
						<textarea
							id="review-cancel-message"
							name="adminStatusMessage"
							bind:value={reviewMessage}
							rows="5"
							placeholder="Explain why the order is being cancelled."
							required
						></textarea>
					</div>
					<div class="modal-actions">
						<button type="button" class="secondary" onclick={closeReviewModal}>Back</button>
						<button class="workflow-btn destructive modal-destructive">Cancel Order</button>
					</div>
				</form>
			{/if}
		</div>
	</dialog>
{/if}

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
		max-width: 80rem;
		margin: 0 auto;
	}

	.page-header {
		margin-bottom: 1.5rem;
	}

	.page-header.admin {
		margin-bottom: 3rem;
	}

	.back-link {
		display: inline-block;
		margin-bottom: 1.5rem;
		color: #64748b;
		text-decoration: none;
		font-weight: 600;
		font-size: 0.9rem;
	}

	.header-main {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
	}

	h1 {
		margin: 0;
		font-size: 2.5rem;
		font-weight: 900;
		letter-spacing: -0.05em;
	}

	.header-meta {
		margin: 0.35rem 0 0;
		color: #64748b;
		font-size: 0.92rem;
		font-weight: 600;
	}

	.status-badge {
		padding: 0.5rem 1rem;
		border-radius: 2rem;
		font-weight: 900;
		font-size: 0.82rem;
		letter-spacing: 0.08em;
		background: #e2e8f0;
		color: #475569;
		white-space: nowrap;
	}

	.status-badge[data-status="pending_review"] {
		background: #fff7ed;
		color: #c2410c;
	}

	.status-badge[data-status="changes_requested"] {
		background: #fef3c7;
		color: #92400e;
	}

	.status-badge[data-status="cancelled"] {
		background: #fee2e2;
		color: #991b1b;
	}

	.status-badge[data-status="pending"] {
		background: #e2e8f0;
		color: #475569;
	}

	.status-badge[data-status="printed"] {
		background: #dbeafe;
		color: #1d4ed8;
	}

	.status-badge[data-status="pickup"] {
		background: #dcfce7;
		color: #166534;
	}

	.status-badge[data-status="complete"] {
		background: #eff6ff;
		color: #1d4ed8;
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 0.7fr;
		gap: 2rem;
		align-items: start;
	}

	.main-content,
	.sidebar {
		display: grid;
		gap: 2rem;
	}

	.card {
		background: #ffffff;
		border: 1px solid #e2e8f0;
		border-radius: 1.5rem;
		box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
		overflow: hidden;
	}

	.card-header {
		padding: 1.25rem 1.5rem;
		border-bottom: 1px solid #f1f5f9;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.collapsible-card summary {
		list-style: none;
		cursor: pointer;
	}

	.collapsible-card summary::-webkit-details-marker {
		display: none;
	}

	.card-header h3 {
		margin: 0;
		font-size: 1.1rem;
		font-weight: 850;
		letter-spacing: -0.02em;
	}

	.card-header.paid {
		background: linear-gradient(90deg, #f0fdf4 0%, #ecfdf5 100%);
		border-bottom-color: #bbf7d0;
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

	.completion-photo-body {
		padding-top: 0;
		display: flex;
		justify-content: center;
	}

	.completion-photo-image {
		display: block;
		width: auto;
		max-width: 100%;
		height: auto;
		max-height: 30rem;
		object-fit: contain;
		border-radius: 1rem;
		border: 1px solid #dbe3ee;
		background: #f8fafc;
	}

	.summary-chev {
		color: #94a3b8;
		font-size: 1rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.2s ease;
		flex-shrink: 0;
	}

	.collapsible-card[open] .summary-chev {
		transform: rotate(180deg);
	}

	.customer-card-body {
		display: grid;
		gap: 1.25rem;
	}

	.fulfillment-block {
		display: grid;
		gap: 0.9rem;
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid #f1f5f9;
	}

	.fulfillment-address {
		display: grid;
		gap: 0.2rem;
		margin: 0;
		font-style: normal;
		color: #0f172a;
		line-height: 1.55;
	}

	.fulfillment-contact {
		display: grid;
		gap: 0.35rem;
	}

	.fulfillment-contact p {
		margin: 0;
		color: #475569;
		font-size: 0.92rem;
	}

	.customer-info {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	.avatar {
		width: 3rem;
		height: 3rem;
		background: #eff6ff;
		color: #2563eb;
		border-radius: 999px;
		display: grid;
		place-items: center;
		font-weight: 900;
		font-size: 1.2rem;
	}

	.customer-info p {
		margin: 0;
		color: #64748b;
		font-size: 0.9rem;
	}

	.timeline-list {
		display: grid;
		gap: 1.1rem;
		position: relative;
		padding-left: 0.5rem;
	}

	.timeline-item {
		position: relative;
		display: grid;
		grid-template-columns: 2rem minmax(0, 1fr);
		gap: 0.9rem;
		padding: 0 0 0.25rem;
	}

	.timeline-item::before {
		content: "";
		position: absolute;
		left: 0.93rem;
		top: 2rem;
		bottom: -1.1rem;
		width: 1px;
		background: #dbe4f0;
	}

	.timeline-item:last-child::before {
		display: none;
	}

	.timeline-marker {
		position: relative;
		z-index: 1;
		padding-top: 0.1rem;
	}

	.timeline-dot {
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 999px;
		display: grid;
		place-items: center;
		font-size: 0.78rem;
		font-weight: 900;
		background: #e2e8f0;
		color: #475569;
		box-shadow: 0 0 0 4px #ffffff;
	}

	.timeline-item[data-severity="warning"] .timeline-dot {
		background: #ffedd5;
		color: #c2410c;
	}

	.timeline-item[data-severity="error"] .timeline-dot {
		background: #ffe4e6;
		color: #be123c;
	}

	.timeline-item-body {
		display: grid;
		gap: 0.55rem;
		padding-bottom: 0.35rem;
		min-width: 0;
		overflow: hidden;
	}

	.timeline-title-row {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.timeline-title-row strong {
		font-size: 1rem;
		line-height: 1.35;
	}

	.timeline-meta,
	.timeline-message,
	.timeline-details summary {
		margin: 0;
	}

	.timeline-meta,
	.timeline-details summary,
	.timeline-detail-row span {
		color: #64748b;
		font-size: 0.82rem;
	}

	.timeline-message {
		color: #334155;
		line-height: 1.55;
		word-break: break-all;
	}

	.timeline-severity,
	.timeline-tag {
		display: inline-flex;
		align-items: center;
		border-radius: 999px;
		font-size: 0.68rem;
		font-weight: 900;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.timeline-severity {
		padding: 0.2rem 0.5rem;
		flex-shrink: 0;
	}

	.timeline-item[data-severity="warning"] .timeline-severity {
		background: #ffedd5;
		color: #c2410c;
	}

	.timeline-item[data-severity="error"] .timeline-severity {
		background: #ffe4e6;
		color: #be123c;
	}

	.timeline-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.timeline-tag {
		padding: 0.2rem 0.48rem;
		background: #f8fafc;
		color: #475569;
		border: 1px solid #e2e8f0;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.timeline-details {
		margin-top: 0.1rem;
	}

	.timeline-details summary {
		list-style: none;
		cursor: pointer;
		font-weight: 700;
	}

	.timeline-details summary::-webkit-details-marker {
		display: none;
	}

	.timeline-detail-list {
		margin-top: 0.65rem;
		display: grid;
		gap: 0.45rem;
		padding: 0.8rem 0.9rem;
		border-radius: 0.85rem;
		background: #f8fafc;
		border: 1px solid #eef2f7;
	}

	.timeline-detail-row {
		display: grid;
		gap: 0.22rem;
	}

	.timeline-detail-row code {
		font-family:
			ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New",
			monospace;
		font-size: 0.79rem;
		color: #0f172a;
		word-break: break-all;
	}

	.timeline-item[data-severity="warning"] .timeline-detail-list {
		background: #fffaf4;
		border-color: #ffedd5;
	}

	.timeline-item[data-severity="error"] .timeline-detail-list {
		background: #fff5f6;
		border-color: #ffe4e6;
	}

	.card-actions {
		padding: 0 1.5rem 1.5rem;
	}

	.secondary-btn {
		height: 3rem;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 0.85rem;
		text-decoration: none;
		font-weight: 850;
		font-size: 0.9rem;
		background: #ffffff;
		border: 1px solid #e2e8f0;
		color: #475569;
		transition: all 0.2s ease;
	}

	.secondary-btn:hover {
		background: #f8fafc;
		border-color: #cbd5e1;
		color: #2563eb;
	}

	.workflow-actions {
		margin-top: 1.5rem;
		display: grid;
		gap: 0.75rem;
	}

	.workflow-btn {
		width: 100%;
		height: 3.2rem;
		border-radius: 0.85rem;
		font-weight: 850;
		font-size: 0.95rem;
		cursor: pointer;
		background: #ffffff;
		border: 1px solid #dbeafe;
		color: #2563eb;
		transition: all 0.2s;
	}

	.workflow-btn.primary {
		background: #2563eb;
		color: #ffffff;
		border: none;
	}

	.workflow-btn.destructive {
		background: #fff1f2;
		border: 1px solid #fecdd3;
		color: #be123c;
	}

	.workflow-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.primary,
	.secondary {
		height: 3.1rem;
		padding: 0 1.2rem;
		border-radius: 0.85rem;
		font-weight: 850;
		font-size: 0.95rem;
		cursor: pointer;
		transition: all 0.2s ease;
	}

	.primary {
		border: none;
		background: #2563eb;
		color: #ffffff;
		box-shadow: 0 8px 16px rgba(37, 99, 235, 0.2);
	}

	.secondary {
		border: 1px solid #dbeafe;
		background: #ffffff;
		color: #0f172a;
	}

	.summary-list {
		display: grid;
		gap: 0.75rem;
	}

	.summary-row {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		font-size: 0.9rem;
		color: #64748b;
		font-weight: 600;
	}

	.invoice-status {
		text-transform: capitalize;
	}

	.review-note {
		margin: 0;
		color: #64748b;
		line-height: 1.55;
		font-size: 0.92rem;
	}

	.packing-card .card-body {
		display: grid;
		gap: 1rem;
	}

	.packing-note {
		padding-top: 0.25rem;
	}

	.packing-result {
		padding-top: 0.25rem;
	}

	.packing-divider {
		width: 100%;
		margin: 0.25rem 0 0.5rem;
		border: 0;
		border-top: 1px solid #dbeafe;
	}

	.packing-result-label {
		margin: 0;
		color: #2563eb;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.packing-result-name {
		margin: 0.35rem 0 0;
		font-size: 1.15rem;
		font-weight: 850;
		color: #0f172a;
	}

	.packing-result-meta {
		margin: 0.25rem 0 0;
		color: #475569;
		font-size: 0.92rem;
		font-weight: 600;
	}

	.compact-summary {
		margin-top: 0.9rem;
	}

	.packing-evaluations {
		display: grid;
		gap: 0.65rem;
	}

	.packing-visualization-panel {
		display: grid;
		gap: 0.9rem;
		margin-top: 1.25rem;
	}

	.packing-box-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.65rem;
	}

	.packing-box-list li {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.8rem 0.95rem;
		border: 1px solid #e2e8f0;
		border-radius: 0.9rem;
		background: #f8fafc;
		color: #475569;
		font-size: 0.9rem;
	}

	.review-message {
		margin-top: 1rem;
		padding: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		background: #f8fafc;
	}

	.review-message-label {
		margin: 0 0 0.45rem;
		font-size: 0.75rem;
		font-weight: 900;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #64748b;
	}

	.review-pricing {
		margin-top: 1.25rem;
		display: grid;
		gap: 0.55rem;
	}

	.review-pricing label {
		font-size: 0.76rem;
		font-weight: 900;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #64748b;
	}

	.review-pricing input {
		height: 3rem;
		padding: 0 0.95rem;
		border-radius: 0.85rem;
		border: 1px solid #cbd5e1;
		font: inherit;
		font-size: 1rem;
		font-weight: 700;
		color: #0f172a;
		background: #ffffff;
	}

	.review-pricing input[type="file"] {
		height: auto;
		padding: 0.8rem 0.95rem;
		font-size: 0.95rem;
		font-weight: 600;
	}

	.review-pricing textarea {
		min-height: 8rem;
		padding: 0.95rem;
		border-radius: 0.85rem;
		border: 1px solid #cbd5e1;
		font: inherit;
		font-size: 0.98rem;
		color: #0f172a;
		background: #ffffff;
		resize: vertical;
	}

	.review-pricing p {
		margin: 0;
		color: #64748b;
		font-size: 0.86rem;
		line-height: 1.5;
	}

	.shipping-pricing-mode {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		margin-top: 0.35rem;
	}

	.shipping-pricing-mode button {
		height: 2.9rem;
		padding: 0 0.95rem;
		border-radius: 0.85rem;
		border: 1px solid #cbd5e1;
		background: #ffffff;
		color: #0f172a;
		font: inherit;
		font-size: 0.92rem;
		font-weight: 800;
	}

	.shipping-pricing-mode button.active {
		border-color: #2563eb;
		background: #eff6ff;
		color: #1d4ed8;
	}

	.shipping-pricing-mode button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.shippo-rate-panel {
		display: grid;
		gap: 0.85rem;
		margin-top: 0.35rem;
	}

	.shippo-rate-panel-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.75rem;
	}

	.shippo-rate-panel-head strong {
		display: block;
		color: #0f172a;
		font-size: 0.95rem;
	}

	.shippo-rate-panel-head p {
		margin-top: 0.2rem;
	}

	.refresh-rates {
		height: 2.6rem;
		padding: 0 0.95rem;
		white-space: nowrap;
	}

	.shippo-rate-list {
		max-height: 500px;
		overflow: auto;
		display: grid;
		gap: 0.75rem;
		padding-right: 0.2rem;
	}

	.shippo-rate-card {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		width: 100%;
		padding: 0.95rem 1rem;
		border-radius: 0.95rem;
		border: 1px solid #dbeafe;
		background: #f8fafc;
		color: #0f172a;
		text-align: left;
		font: inherit;
	}

	.shippo-rate-card p {
		margin-top: 0.2rem;
	}

	.shippo-rate-card.selected-rate {
		border-color: #2563eb;
		background: #eff6ff;
		box-shadow: inset 0 0 0 1px #93c5fd;
	}

	.review-modal-form {
		display: grid;
		gap: 0;
	}

	.revision-upload-form {
		display: grid;
		gap: 0.75rem;
	}

	.revision-upload-panel {
		margin-top: 1.5rem;
		display: grid;
		gap: 1rem;
	}

	.revision-upload-shell :global(.root) {
		margin: 0;
		max-width: none;
		padding: 0;
		border: none;
		background: transparent;
	}

	.revision-upload-shell :global(form) {
		min-height: 10.5rem;
		height: auto;
	}

	.upload-summary {
		margin-top: 0;
	}

	.revision-upload-form label {
		font-size: 0.76rem;
		font-weight: 900;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #64748b;
	}

	.revision-upload-form input,
	.revision-upload-form textarea {
		width: 100%;
		border: 1px solid #cbd5e1;
		border-radius: 0.85rem;
		background: #ffffff;
		font: inherit;
		color: #0f172a;
	}

	.revision-upload-form input {
		padding: 0.85rem 0.95rem;
	}

	.revision-upload-form textarea {
		min-height: 7rem;
		padding: 0.95rem;
		resize: vertical;
	}

	.form-message {
		margin: 0 0 1rem;
		padding: 0.9rem 1rem;
		border-radius: 0.9rem;
		font-size: 0.92rem;
		font-weight: 600;
	}

	.form-message.success {
		background: #ecfdf5;
		border: 1px solid #bbf7d0;
		color: #166534;
	}

	.form-message.error {
		background: #fff1f2;
		border: 1px solid #fecdd3;
		color: #be123c;
	}

	.form-message.warning {
		background: #fff7ed;
		border: 1px solid #fed7aa;
		color: #c2410c;
	}

	.revision-list {
		display: grid;
		gap: 0.9rem;
	}

	.revision-row {
		padding: 1rem;
		border: 1px solid #e2e8f0;
		border-radius: 1rem;
		background: #f8fafc;
	}

	.revision-row-head {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: flex-start;
	}

	.revision-row-head strong,
	.revision-row-head p,
	.revision-meta,
	.revision-note {
		margin: 0;
	}

	.revision-row-head p,
	.revision-meta,
	.empty-state {
		color: #64748b;
	}

	.revision-meta {
		margin-top: 0.35rem;
		font-size: 0.88rem;
	}

	.revision-note {
		margin-top: 0.65rem;
		color: #334155;
		line-height: 1.5;
	}

	.revision-badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
		justify-content: flex-end;
	}

	.revision-badge {
		display: inline-flex;
		align-items: center;
		padding: 0.25rem 0.55rem;
		border-radius: 999px;
		font-size: 0.72rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.revision-badge.current {
		background: #dbeafe;
		color: #1d4ed8;
	}

	.revision-badge.approved {
		background: #dcfce7;
		color: #166534;
	}

	.revision-link {
		display: inline-flex;
		margin-top: 0.8rem;
		color: #2563eb;
		font-weight: 800;
		text-decoration: none;
	}

	.modal {
		padding: 0;
		border: none;
		background: #ffffff;
		border-radius: 1.5rem;
		width: 100%;
		max-width: 42rem;
		box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
		overflow: hidden;
	}

	.modal::backdrop {
		background: rgba(15, 23, 42, 0.7);
	}

	.modal-content {
		padding: 2rem;
		max-height: min(80vh, 48rem);
		overflow: auto;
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
		margin-top: 1.5rem;
	}

	.modal-empty-state {
		margin-bottom: 0;
	}

	.modal-revision-list {
		margin-top: 0.5rem;
	}

	.modal-destructive {
		width: auto;
		padding: 0 1.2rem;
	}

	@media (max-width: 1024px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 640px) {
		.header-main {
			flex-direction: column;
			align-items: flex-start;
		}

		.completion-photo-image {
			max-height: none;
		}
	}
</style>
