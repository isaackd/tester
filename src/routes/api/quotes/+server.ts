import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "$lib/server/db";
import { quotes } from "$lib/server/db/schema";
import { logAuditEvent } from "$lib/server/audit";
import { getClientIp, getUserAgent, runLoggedDbOperation, summarizeText } from "$lib/server/logger";
import { attachSliceJobToQuote, findLatestSliceResult } from "$lib/server/slicer/jobs";
import { canUseModelForQuoteCreation } from "$lib/server/models/access";
import { limitedJson, quoteLimiter } from "$lib/server/security/rateLimit";
import { contentLengthExceeds, sameOriginJsonGuard } from "$lib/server/security/request";
import {
	getQuoteManualReviewReasonCode,
	type QuoteManualReviewReason,
} from "$lib/quote/manualReview";
import { generateQuotePublicId, insertWithPublicIdRetry } from "$lib/server/publicIds";
import { getQuoteAccessContext } from "$lib/server/quote/access";
import {
	exceedsInstantQuoteSizeLimit,
	getInstantQuoteSizeLimitStatusMessage,
} from "$lib/server/quote/instantQuoteSize";
import { resolveQuoteLifecycle } from "$lib/server/quote/lifecycle";
import { getMaterialCatalog } from "$lib/server/materialConfigStore";
import { getQuotePricingConfig } from "$lib/server/quotePricingConfig";

const createQuoteSchema = z.object({
	modelId: z.string(),
	unit: z.enum(["mm", "cm", "in"]),
	material: z.string().trim().min(1).max(64),
	finish: z
		.string()
		.max(100)
		.optional()
		.transform((value) => {
			const trimmed = value?.trim();
			return trimmed ? trimmed : null;
		}),
	notes: z
		.string()
		.max(1000)
		.nullish()
		.transform((value) => {
			const trimmed = value?.trim();
			return trimmed ? trimmed : null;
		}),
	infill: z.number().int().min(0).max(100).default(100),
	quantity: z.number().int().positive().default(1),
	isManual: z.boolean().default(false),
	manualStatusMessage: z
		.string()
		.max(255)
		.nullish()
		.transform((value) => {
			const trimmed = value?.trim();
			return trimmed ? trimmed : null;
		}),
});

export const POST: RequestHandler = async (event) => {
	const { request } = event;
	const logger = event.locals.logger;
	const originError = sameOriginJsonGuard(event);
	if (originError) {
		return originError;
	}

	const limitedResponse = await limitedJson(event, quoteLimiter, undefined, {
		limiterName: "quote",
		action: "quote_create",
	});
	if (limitedResponse) {
		return limitedResponse;
	}

	if (contentLengthExceeds(request, 16 * 1024)) {
		return json({ success: false, error: "Request body is too large." }, { status: 413 });
	}

	try {
		// Parse and validate request body
		const body = await request.json();
		const validatedData = createQuoteSchema.parse(body);

		const {
			modelId,
			unit,
			material,
			finish,
			notes,
			infill,
			quantity,
			isManual,
			manualStatusMessage,
		} = validatedData;

		const { userId, sessionTokenHash } = await getQuoteAccessContext(event, {
			createGuestSession: true,
		});

		const model = await canUseModelForQuoteCreation({
			modelId,
			userId,
			sessionTokenHash,
		});

		if (!model) {
			return json({ success: false, error: "Invalid or inaccessible model." }, { status: 400 });
		}

		const [quotePricingConfig, materialCatalog] = await Promise.all([
			getQuotePricingConfig(),
			getMaterialCatalog(),
		]);
		if (!materialCatalog[material]) {
			return json({ success: false, error: "Unknown material selection." }, { status: 400 });
		}

		const oversizeCheck = exceedsInstantQuoteSizeLimit({
			analysisJson: model.blob.analysisJson,
			unit,
			maxInstantQuoteDimensionMm: quotePricingConfig.maxInstantQuoteDimensionMm,
		});
		const forcedManualStatusMessage = oversizeCheck.exceeds
			? getInstantQuoteSizeLimitStatusMessage(quotePricingConfig.maxInstantQuoteDimensionMm)
			: null;
		const requiresManualReview = isManual || oversizeCheck.exceeds;

		const sliceMatch = requiresManualReview
			? { job: null, result: null }
			: await findLatestSliceResult({
					modelId,
					unit,
					material,
					infill,
				});
		if (!requiresManualReview && !sliceMatch.result) {
			return json(
				{ success: false, error: "Quote estimate is still preparing. Please try again." },
				{ status: 409 }
			);
		}
		const lifecycle = resolveQuoteLifecycle({
			volumeMm3: model.blob.volumeMm3,
			unit,
			material,
			infill,
			quantity,
			notes,
			sliceMetrics: sliceMatch.result
				? {
						estimatedPrintTimeSeconds: sliceMatch.result.estimatedPrintTimeSeconds,
						filamentUsedGrams: sliceMatch.result.filamentUsedGrams,
					}
				: null,
			manualRequested: requiresManualReview,
			fallbackStatusMessage: forcedManualStatusMessage ?? manualStatusMessage,
			pricingConfig: quotePricingConfig,
			materials: materialCatalog,
		});

		const insertedQuote = await runLoggedDbOperation(
			logger,
			{ operation: "insert", table: "quotes" },
			() =>
				insertWithPublicIdRetry({
					entityName: "quote",
					generatePublicId: generateQuotePublicId,
					collisionMarkers: ["quotes.public_id", "quotes.publicId"],
					insert: (publicId) =>
						db
							.insert(quotes)
							.values({
								publicId,
								modelId,
								userId,
								sessionTokenHash,
								status: lifecycle.status,
								statusMessage: lifecycle.statusMessage,
								unit,
								material,
								finish,
								notes,
								infill,
								quantity,
							})
							.returning({ id: quotes.id, publicId: quotes.publicId }),
				})
		);

		const quoteId = insertedQuote[0].id;
		const quotePublicId = insertedQuote[0].publicId;

		if (sliceMatch.job) {
			await attachSliceJobToQuote(sliceMatch.job.id, quoteId);
			if (lifecycle.status === "needs_review") {
				await db
					.update(quotes)
					.set({
						status: lifecycle.status,
						statusMessage: lifecycle.statusMessage,
					})
					.where(eq(quotes.id, quoteId));
			}
		}

		logger.info(
			{
				requestId: event.locals.requestId,
				userId,
				quoteId,
				quotePublicId,
				modelId,
				material,
				process: "3d_printing",
				quantity,
				reasonCode: lifecycle.manualReason
					? getQuoteManualReviewReasonCode(lifecycle.manualReason as QuoteManualReviewReason)
					: undefined,
				ip: getClientIp(event),
				userAgent: getUserAgent(event),
				noteLength: notes?.length ?? 0,
			},
			"quote.created"
		);
		await logAuditEvent({
			eventName: "quote.created",
			actorType: userId ? "user" : "system",
			actorUserId: userId,
			quoteId,
			modelId,
			severity: "info",
			message: `Quote ${quotePublicId} was created for ${material.toUpperCase()}.`,
			metadata: {
				material,
				quantity,
				unit,
				infill,
				finish: finish ?? undefined,
				isManual: lifecycle.status === "needs_review",
			},
			requestId: event.locals.requestId,
		});

		return json({
			success: true,
			quoteId: quotePublicId,
			status: lifecycle.status,
			requiresAccount: !userId,
			createdAt: Date.now(),
		});
	} catch (error) {
		if (error instanceof z.ZodError) {
			return json(
				{ success: false, error: "Invalid request data", details: error.issues },
				{ status: 400 }
			);
		}

		logger.error(
			{
				err: error,
				requestId: event.locals.requestId,
				ip: getClientIp(event),
				userAgent: getUserAgent(event),
				reason: summarizeText(error instanceof Error ? error.message : "quote creation failed"),
			},
			"quote.submitted"
		);
		return json({ success: false, error: "Failed to create quote" }, { status: 500 });
	}
};
