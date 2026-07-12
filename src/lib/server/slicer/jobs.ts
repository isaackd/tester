import { and, desc, eq, sql } from "drizzle-orm";
import type { Unit } from "$lib/server/db";
import { db } from "$lib/server/db";
import { quotes, sliceJobs, sliceResults } from "$lib/server/db/schema";
import type { MaterialId } from "$lib/materials";

export type SliceConfig = {
	modelId: string;
	unit: Unit;
	material: MaterialId;
	infill: number;
};

export async function findLatestSliceJob(config: SliceConfig) {
	return db.query.sliceJobs.findFirst({
		where: and(
			eq(sliceJobs.modelId, config.modelId),
			eq(sliceJobs.unit, config.unit),
			eq(sliceJobs.material, config.material),
			eq(sliceJobs.infill, config.infill)
		),
		orderBy: [desc(sliceJobs.createdAt), desc(sliceJobs.id)],
	});
}

export async function findLatestSliceResult(config: SliceConfig) {
	const job = await db.query.sliceJobs.findFirst({
		where: and(
			eq(sliceJobs.modelId, config.modelId),
			eq(sliceJobs.unit, config.unit),
			eq(sliceJobs.material, config.material),
			eq(sliceJobs.infill, config.infill),
			eq(sliceJobs.status, "completed")
		),
		orderBy: [desc(sliceJobs.createdAt), desc(sliceJobs.id)],
		with: {
			results: {
				orderBy: [desc(sliceResults.createdAt), desc(sliceResults.id)],
				limit: 1,
			},
		},
	});

	return {
		job,
		result: job?.results[0] ?? null,
	};
}

export async function findLatestQuoteSliceJob(config: SliceConfig, quoteId: number) {
	return db.query.sliceJobs.findFirst({
		where: and(
			eq(sliceJobs.quoteId, quoteId),
			eq(sliceJobs.modelId, config.modelId),
			eq(sliceJobs.unit, config.unit),
			eq(sliceJobs.material, config.material),
			eq(sliceJobs.infill, config.infill)
		),
		orderBy: [desc(sliceJobs.createdAt), desc(sliceJobs.id)],
		with: {
			results: {
				orderBy: [desc(sliceResults.createdAt), desc(sliceResults.id)],
				limit: 1,
			},
		},
	});
}

export async function findLatestQuoteSliceState(config: SliceConfig, quoteId: number) {
	const job = await findLatestQuoteSliceJob(config, quoteId);

	return {
		job,
		result: job?.results[0] ?? null,
	};
}

export async function ensureSliceJob(config: SliceConfig, options?: { quoteId?: number | null }) {
	const existingJob = await findLatestSliceJob(config);

	if (existingJob) {
		if (options?.quoteId && existingJob.quoteId == null) {
			await attachSliceJobToQuote(existingJob.id, options.quoteId);
			return { ...existingJob, quoteId: options.quoteId };
		}

		return existingJob;
	}

	const inserted = await db
		.insert(sliceJobs)
		.values({
			quoteId: options?.quoteId ?? null,
			modelId: config.modelId,
			unit: config.unit,
			material: config.material,
			infill: config.infill,
			status: "pending",
		})
		.returning();

	return inserted[0];
}

export async function createSliceJob(
	config: SliceConfig,
	options?: {
		quoteId?: number | null;
		orderId?: number | null;
		uploadedByUserId?: string | null;
		revisionMessage?: string | null;
		manualReviewRequested?: boolean;
	}
) {
	const inserted = await db
		.insert(sliceJobs)
		.values({
			quoteId: options?.quoteId ?? null,
			orderId: options?.orderId ?? null,
			modelId: config.modelId,
			uploadedByUserId: options?.uploadedByUserId ?? null,
			revisionMessage: options?.revisionMessage?.trim() || null,
			unit: config.unit,
			material: config.material,
			infill: config.infill,
			status: "pending",
			manualReviewRequested: options?.manualReviewRequested ?? false,
		})
		.returning();

	return inserted[0];
}

export async function replaceQuoteSliceTarget(quoteId: number, config: SliceConfig) {
	await db.transaction(async (tx) => {
		await tx
			.update(quotes)
			.set({
				modelId: config.modelId,
				status: "uploaded",
				statusMessage: null,
			})
			.where(eq(quotes.id, quoteId));

		await tx
			.update(sliceResults)
			.set({ quoteId: null })
			.where(
				sql`${sliceResults.jobId} IN (
					SELECT ${sliceJobs.id}
					FROM ${sliceJobs}
					WHERE ${sliceJobs.quoteId} = ${quoteId}
				)`
			);

		await tx.update(sliceJobs).set({ quoteId: null }).where(eq(sliceJobs.quoteId, quoteId));
	});
}

export async function attachSliceJobToQuote(jobId: number, quoteId: number) {
	await db.transaction(async (tx) => {
		await tx.update(sliceJobs).set({ quoteId }).where(eq(sliceJobs.id, jobId));
		await tx.update(sliceResults).set({ quoteId }).where(eq(sliceResults.jobId, jobId));

		const job = await tx.query.sliceJobs.findFirst({
			where: eq(sliceJobs.id, jobId),
		});

		if (job?.status === "completed") {
			await tx
				.update(quotes)
				.set({
					status: "quoted",
					statusMessage: null,
				})
				.where(eq(quotes.id, quoteId));
		} else if (job?.status === "slicing" || job?.status === "pending") {
			await tx
				.update(quotes)
				.set({
					status: "slicing",
					statusMessage: null,
				})
				.where(eq(quotes.id, quoteId));
		}
	});
}
