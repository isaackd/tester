import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "$lib/server/auth";
import { db } from "$lib/server/db";
import { sliceJobs, sliceResults } from "$lib/server/db/schema";
import { canUseModelForQuoteCreation } from "$lib/server/models/access";
import { getOrCreateQuoteSessionToken, hashQuoteSessionToken } from "$lib/server/quote/session";
import { limitedJson, fileReadLimiter, slicePreviewLimiter } from "$lib/server/security/rateLimit";
import { contentLengthExceeds, sameOriginJsonGuard } from "$lib/server/security/request";
import { buildQuotePricingResult, getQuoteProgressLabel } from "$lib/server/quote/status";
import { getMaterialCatalog } from "$lib/server/materialConfigStore";
import {
	exceedsInstantQuoteSizeLimit,
	getInstantQuoteSizeLimitStatusMessage,
} from "$lib/server/quote/instantQuoteSize";
import { getQuotePricingConfig } from "$lib/server/quotePricingConfig";
import { ensureSliceJob, findLatestSliceResult } from "$lib/server/slicer/jobs";

const slicePreviewSchema = z.object({
	unit: z.enum(["mm", "cm", "in"]),
	material: z.string().trim().min(1).max(64),
	infill: z.number().int().min(0).max(100).default(100),
});

const slicePreviewPollSchema = z.object({
	jobId: z.number().int().positive(),
});

export const POST: RequestHandler = async (event) => {
	const originError = sameOriginJsonGuard(event);
	if (originError) {
		return originError;
	}

	const limitedResponse = await limitedJson(
		event,
		slicePreviewLimiter,
		"Too many quote preview requests. Please try again later.",
		{
			limiterName: "slice_preview",
			action: "slice_preview_start",
		}
	);
	if (limitedResponse) {
		return limitedResponse;
	}

	if (contentLengthExceeds(event.request, 8 * 1024)) {
		return json({ success: false, error: "Request body is too large." }, { status: 413 });
	}

	try {
		const body = await event.request.json();
		const parsed = slicePreviewSchema.parse(body);
		const access = await getAccessibleModel(event, event.params.modelId);

		if (!access) {
			return json({ success: false, error: "Invalid or inaccessible model." }, { status: 400 });
		}

		const materialCatalog = await getMaterialCatalog();
		if (!materialCatalog[parsed.material]) {
			return json({ success: false, error: "Unknown material selection." }, { status: 400 });
		}

		const quotePricingConfig = await getQuotePricingConfig();
		const oversizeCheck = exceedsInstantQuoteSizeLimit({
			analysisJson: access.blob.analysisJson,
			unit: parsed.unit,
			maxInstantQuoteDimensionMm: quotePricingConfig.maxInstantQuoteDimensionMm,
		});

		if (oversizeCheck.exceeds) {
			return json({
				success: true,
				status: "needs_review",
				progressLabel: getQuoteProgressLabel("needs_review"),
				errorMessage: getInstantQuoteSizeLimitStatusMessage(
					quotePricingConfig.maxInstantQuoteDimensionMm
				),
			});
		}

		const existing = await findLatestSliceResult({
			modelId: access.id,
			unit: parsed.unit,
			material: parsed.material,
			infill: parsed.infill,
		});

		if (existing.job && existing.result) {
			const payload = buildPreviewPayload({
				status: "quoted",
				progressLabel: getQuoteProgressLabel("quoted"),
				jobId: existing.job.id,
				modelVolumeMm3: access.blob.volumeMm3,
				unit: parsed.unit,
				material: parsed.material,
				infill: parsed.infill,
				quantity: 1,
				pricingConfig: quotePricingConfig,
				materials: materialCatalog,
				sliceResult: existing.result,
			});

			if (!payload.result.pricing) {
				return json({
					success: true,
					jobId: existing.job.id,
					status: "needs_review",
					progressLabel: getQuoteProgressLabel("needs_review"),
					errorMessage: "We couldn't finalize automatic pricing for this configuration.",
				});
			}

			return json(payload);
		}

		const job = await ensureSliceJob({
			modelId: access.id,
			unit: parsed.unit,
			material: parsed.material,
			infill: parsed.infill,
		});

		return json(buildPendingPreviewPayload(job));
	} catch (error) {
		if (error instanceof z.ZodError) {
			return json(
				{ success: false, error: "Invalid request data", details: error.issues },
				{ status: 400 }
			);
		}

		throw error;
	}
};

export const GET: RequestHandler = async (event) => {
	const limitedResponse = await limitedJson(
		event,
		fileReadLimiter,
		"Too many quote preview polling requests. Please try again later.",
		{
			limiterName: "file_read",
			action: "slice_preview_poll",
		}
	);
	if (limitedResponse) {
		return limitedResponse;
	}

	try {
		const parsed = slicePreviewPollSchema.parse({
			jobId: Number(event.url.searchParams.get("jobId")),
		});
		const access = await getAccessibleModel(event, event.params.modelId);

		if (!access) {
			return json({ success: false, error: "Invalid or inaccessible model." }, { status: 400 });
		}

		const job = await db.query.sliceJobs.findFirst({
			where: and(eq(sliceJobs.id, parsed.jobId), eq(sliceJobs.modelId, access.id)),
			with: {
				results: {
					orderBy: [desc(sliceResults.createdAt), desc(sliceResults.id)],
					limit: 1,
				},
			},
		});

		if (!job) {
			return json({ success: false, error: "Slice preview job not found." }, { status: 404 });
		}

		const result = job.results[0] ?? null;
		if (job.status === "completed" && result) {
			const [quotePricingConfig, materialCatalog] = await Promise.all([
				getQuotePricingConfig(),
				getMaterialCatalog(),
			]);
			const oversizeCheck = exceedsInstantQuoteSizeLimit({
				analysisJson: access.blob.analysisJson,
				unit: job.unit,
				maxInstantQuoteDimensionMm: quotePricingConfig.maxInstantQuoteDimensionMm,
			});

			if (oversizeCheck.exceeds) {
				return json({
					success: true,
					jobId: job.id,
					status: "needs_review",
					progressLabel: getQuoteProgressLabel("needs_review"),
					errorMessage: getInstantQuoteSizeLimitStatusMessage(
						quotePricingConfig.maxInstantQuoteDimensionMm
					),
				});
			}

			const payload = buildPreviewPayload({
				status: "quoted",
				progressLabel: getQuoteProgressLabel("quoted"),
				jobId: job.id,
				modelVolumeMm3: access.blob.volumeMm3,
				unit: job.unit,
				material: job.material,
				infill: job.infill,
				quantity: 1,
				pricingConfig: quotePricingConfig,
				materials: materialCatalog,
				sliceResult: result,
			});

			if (!payload.result.pricing) {
				return json({
					success: true,
					jobId: job.id,
					status: "needs_review",
					progressLabel: getQuoteProgressLabel("needs_review"),
					errorMessage: "We couldn't finalize automatic pricing for this configuration.",
				});
			}

			return json(payload);
		}

		if (job.status === "failed") {
			return json({
				success: true,
				jobId: job.id,
				status: "needs_review",
				progressLabel: getQuoteProgressLabel("needs_review"),
				errorMessage:
					job.lastError ?? "We couldn't finalize automatic pricing for this configuration.",
			});
		}

		return json(buildPendingPreviewPayload(job));
	} catch (error) {
		if (error instanceof z.ZodError) {
			return json(
				{ success: false, error: "Invalid request data", details: error.issues },
				{ status: 400 }
			);
		}

		throw error;
	}
};

async function getAccessibleModel(event: Parameters<RequestHandler>[0], modelId: string) {
	const session = await auth.api.getSession({
		headers: event.request.headers,
	});
	const userId = session?.user?.id ?? null;
	const sessionToken = userId ? null : getOrCreateQuoteSessionToken(event.cookies);
	const sessionTokenHash = sessionToken ? hashQuoteSessionToken(sessionToken) : null;

	return canUseModelForQuoteCreation({
		modelId,
		userId,
		sessionTokenHash,
	});
}

function buildPreviewPayload(args: {
	status: "quoted";
	progressLabel: string;
	jobId: number;
	modelVolumeMm3: number;
	unit: "mm" | "cm" | "in";
	material: z.infer<typeof slicePreviewSchema>["material"];
	infill: number;
	quantity: number;
	pricingConfig?: Parameters<typeof buildQuotePricingResult>[0]["pricingConfig"];
	materials?: Parameters<typeof buildQuotePricingResult>[0]["materials"];
	sliceResult: {
		estimatedPrintTimeSeconds: number | null;
		filamentUsedGrams: number | null;
	};
}) {
	return {
		success: true,
		jobId: args.jobId,
		status: args.status,
		progressLabel: args.progressLabel,
		result: {
			pricing: buildQuotePricingResult({
				volumeMm3: args.modelVolumeMm3,
				unit: args.unit,
				material: args.material,
				infill: args.infill,
				quantity: args.quantity,
				pricingConfig: args.pricingConfig,
				materials: args.materials,
				sliceMetrics: {
					estimatedPrintTimeSeconds: args.sliceResult.estimatedPrintTimeSeconds,
					filamentUsedGrams: args.sliceResult.filamentUsedGrams,
				},
			}),
		},
	};
}

function buildPendingPreviewPayload(job: {
	id: number;
	status: "pending" | "slicing" | "completed" | "failed";
	lastError: string | null;
}) {
	return {
		success: true,
		jobId: job.id,
		status:
			job.status === "completed" ? "quoted" : job.status === "failed" ? "needs_review" : "slicing",
		progressLabel:
			job.status === "completed"
				? getQuoteProgressLabel("quoted")
				: job.status === "failed"
					? getQuoteProgressLabel("needs_review")
					: "Preparing your quote",
		errorMessage:
			job.status === "failed" ? (job.lastError ?? "We couldn't prepare this quote.") : null,
	};
}
