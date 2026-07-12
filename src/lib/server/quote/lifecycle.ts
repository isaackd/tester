import type { MaterialKind, Unit } from "$lib/server/db";
import type { QuotePricingConfig } from "$lib/quotePricingConfig";
import type { MaterialCatalog } from "$lib/materials";
import {
	getQuoteManualReviewReason,
	getQuoteManualReviewStatusMessage,
	normalizeCustomerNotes,
} from "$lib/quote/manualReview";
import { buildQuotePricingResult } from "$lib/server/quote/status";

export function resolveQuoteLifecycle(args: {
	volumeMm3: number;
	unit: Unit;
	material: MaterialKind;
	infill: number;
	quantity: number;
	notes?: string | null;
	sliceMetrics?:
		| {
				estimatedPrintTimeSeconds?: number | null;
				filamentUsedGrams?: number | null;
		  }
		| null
		| undefined;
	manualRequested?: boolean;
	fallbackStatusMessage?: string | null;
	pricingConfig?: QuotePricingConfig;
	materials?: MaterialCatalog;
}) {
	const normalizedNotes = normalizeCustomerNotes(args.notes);
	const pricing = args.sliceMetrics
		? buildQuotePricingResult({
				volumeMm3: args.volumeMm3,
				unit: args.unit,
				material: args.material,
				infill: args.infill,
				quantity: args.quantity,
				sliceMetrics: args.sliceMetrics,
				pricingConfig: args.pricingConfig,
				materials: args.materials,
			})
		: null;
	const manualReason = getQuoteManualReviewReason({
		notes: normalizedNotes,
		quantity: args.quantity,
		total: pricing?.total ?? 0,
		isManual: args.manualRequested,
	});

	if (manualReason) {
		return {
			pricing,
			status: "needs_review" as const,
			statusMessage:
				manualReason === "manual_requested" && args.fallbackStatusMessage?.trim()
					? args.fallbackStatusMessage.trim()
					: getQuoteManualReviewStatusMessage(manualReason),
			manualReason,
			normalizedNotes,
		};
	}

	if (!pricing) {
		return {
			pricing: null,
			status: "needs_review" as const,
			statusMessage:
				args.fallbackStatusMessage?.trim() || "This quote has been routed to manual review.",
			manualReason: "manual_requested" as const,
			normalizedNotes,
		};
	}

	return {
		pricing,
		status: "quoted" as const,
		statusMessage: null,
		manualReason: null,
		normalizedNotes,
	};
}
