import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { and, asc, eq } from "drizzle-orm";
import type { Logger } from "pino";
import { logAuditEvent } from "$lib/server/audit";
import { db, type Database } from "$lib/server/db";
import { orderRevisions, orders, quotes, sliceJobs, sliceResults } from "$lib/server/db/schema";
import { logger, summarizeText } from "$lib/server/logger";
import { maxUploadSizeBytes } from "$lib/server/models/uploadValidation";
import { getStoredModelFilePath } from "$lib/server/models/storage";
import { getSliceOutputDir } from "$lib/server/paths";
import { parseGcodeFile, type ParsedGcodeMetadata } from "$lib/server/slicer/parseGcode";
import {
	PrusaSlicerError,
	runPrusaSlicer,
	type RunPrusaSlicerResult,
} from "$lib/server/slicer/runPrusaSlicer";

const workerLogger = logger.child({ worker: "slicer" });
const pollIntervalMs = Number(process.env.SLICER_WORKER_POLL_MS ?? 1_000);

type ClaimedJob = typeof sliceJobs.$inferSelect;
type WorkerLogger = Logger;

export type SlicerWorkerDeps = {
	db?: Database;
	logger?: WorkerLogger;
	sliceOutputDir?: string;
	runPrusaSlicer?: (
		inputPath: string,
		outputPath: string,
		config?: {
			timeoutMs?: number;
			infill?: number | null;
			extraArgs?: string[];
		}
	) => Promise<RunPrusaSlicerResult>;
	parseGcodeFile?: (filePath: string) => Promise<ParsedGcodeMetadata>;
	pollIntervalMs?: number;
	prusaTimeoutMs?: number;
	prusaExtraArgs?: string[];
	sqliteBusyTimeoutMs?: number;
	sqliteBusyRetryDelayMs?: number;
	sqliteBusyMaxRetryDelayMs?: number;
	sqliteBusyMaxAttempts?: number;
};

let shuttingDown = false;

process.on("SIGINT", () => {
	shuttingDown = true;
});

process.on("SIGTERM", () => {
	shuttingDown = true;
});

function resolveWorkerDeps(deps: SlicerWorkerDeps = {}) {
	return {
		db: deps.db ?? db,
		logger: deps.logger ?? workerLogger,
		sliceOutputDir: deps.sliceOutputDir ?? getSliceOutputDir(),
		runPrusaSlicer: deps.runPrusaSlicer ?? runPrusaSlicer,
		parseGcodeFile: deps.parseGcodeFile ?? parseGcodeFile,
		pollIntervalMs: deps.pollIntervalMs ?? pollIntervalMs,
		prusaTimeoutMs: deps.prusaTimeoutMs ?? Number(process.env.PRUSA_SLICER_TIMEOUT_MS ?? 120_000),
		prusaExtraArgs: deps.prusaExtraArgs ?? parseExtraArgs(process.env.PRUSA_SLICER_EXTRA_ARGS),
		sqliteBusyTimeoutMs:
			deps.sqliteBusyTimeoutMs ??
			Number(process.env.SLICER_WORKER_SQLITE_BUSY_TIMEOUT_MS ?? 30_000),
		sqliteBusyRetryDelayMs:
			deps.sqliteBusyRetryDelayMs ??
			Number(process.env.SLICER_WORKER_SQLITE_BUSY_RETRY_DELAY_MS ?? 250),
		sqliteBusyMaxRetryDelayMs:
			deps.sqliteBusyMaxRetryDelayMs ??
			Number(process.env.SLICER_WORKER_SQLITE_BUSY_MAX_RETRY_DELAY_MS ?? 5_000),
		sqliteBusyMaxAttempts:
			deps.sqliteBusyMaxAttempts ?? Number(process.env.SLICER_WORKER_SQLITE_BUSY_MAX_ATTEMPTS ?? 8),
	};
}

export async function runSlicerWorkerLoop(deps: SlicerWorkerDeps = {}) {
	const resolved = resolveWorkerDeps(deps);
	await fs.mkdir(resolved.sliceOutputDir, { recursive: true });
	resolved.logger.info({ pollIntervalMs: resolved.pollIntervalMs }, "slicer_worker.started");

	while (!shuttingDown) {
		try {
			await runSlicerWorkerOnce(resolved);
		} catch (error) {
			resolved.logger.error(
				{
					err: error,
					errorReason: summarizeText(
						error instanceof Error ? error.message : "Slicer worker iteration failed",
						180
					),
				},
				"slicer_worker.iteration_failed"
			);
		}

		await sleep(resolved.pollIntervalMs);
	}

	resolved.logger.info("slicer_worker.stopped");
}

export async function runSlicerWorkerOnce(deps: SlicerWorkerDeps = {}) {
	const resolved = resolveWorkerDeps(deps);
	const claimedJob = await claimPendingJob(resolved);

	if (claimedJob) {
		await processSliceJob(claimedJob, resolved);
	}

	return claimedJob;
}

export async function claimPendingJob(deps: SlicerWorkerDeps = {}) {
	const { db: database } = resolveWorkerDeps(deps);

	return withSqliteBusyTimeout(
		() =>
			database.transaction(async (tx) => {
				const pendingJob = await tx.query.sliceJobs.findFirst({
					where: eq(sliceJobs.status, "pending"),
					orderBy: [asc(sliceJobs.createdAt), asc(sliceJobs.id)],
				});

				if (!pendingJob) {
					return null;
				}

				const claimed = await tx
					.update(sliceJobs)
					.set({
						status: "slicing",
						attempts: pendingJob.attempts + 1,
						claimedAt: new Date(),
						updatedAt: new Date(),
						lastError: null,
					})
					.where(and(eq(sliceJobs.id, pendingJob.id), eq(sliceJobs.status, "pending")))
					.returning();

				if (claimed.length === 0) {
					return null;
				}

				if (pendingJob.quoteId != null) {
					await tx
						.update(quotes)
						.set({
							status: "slicing",
							statusMessage: null,
						})
						.where(eq(quotes.id, pendingJob.quoteId));
				}

				return claimed[0];
			}),
		deps,
		"claiming the next pending slice job"
	);
}

export async function claimSliceJobById(jobId: number, deps: SlicerWorkerDeps = {}) {
	const { db: database } = resolveWorkerDeps(deps);

	return withSqliteBusyTimeout(
		() =>
			database.transaction(async (tx) => {
				const pendingJob = await tx.query.sliceJobs.findFirst({
					where: eq(sliceJobs.id, jobId),
				});

				if (!pendingJob || pendingJob.status !== "pending") {
					return null;
				}

				const claimed = await tx
					.update(sliceJobs)
					.set({
						status: "slicing",
						attempts: pendingJob.attempts + 1,
						claimedAt: new Date(),
						updatedAt: new Date(),
						lastError: null,
					})
					.where(and(eq(sliceJobs.id, pendingJob.id), eq(sliceJobs.status, "pending")))
					.returning();

				if (claimed.length === 0) {
					return null;
				}

				if (pendingJob.quoteId != null) {
					await tx
						.update(quotes)
						.set({
							status: "slicing",
							statusMessage: null,
						})
						.where(eq(quotes.id, pendingJob.quoteId));
				}

				return claimed[0];
			}),
		deps,
		`claiming slice job ${jobId}`
	);
}

export async function runSliceJobNow(jobId: number, deps: SlicerWorkerDeps = {}) {
	const resolved = resolveWorkerDeps(deps);
	const claimedJob = await claimSliceJobById(jobId, resolved);

	if (!claimedJob) {
		return null;
	}

	await processSliceJob(claimedJob, resolved);
	return claimedJob;
}

export async function processSliceJob(job: ClaimedJob, deps: SlicerWorkerDeps = {}) {
	const resolved = resolveWorkerDeps(deps);
	const startedAt = Date.now();
	let outputPath: string | null = null;

	try {
		const sliceJob = await resolved.db.query.sliceJobs.findFirst({
			where: eq(sliceJobs.id, job.id),
			with: {
				model: {
					with: {
						blob: true,
					},
				},
			},
		});

		if (!sliceJob) {
			await failJob(job, "Slice job not found", resolved);
			return;
		}

		if (job.manualReviewRequested) {
			await markQuoteNeedsReview(job, "This quote has been routed for manual review.", resolved);
			return;
		}

		const inputPath = getStoredModelFilePath(
			sliceJob.model.blobHash,
			sliceJob.model.blob.extension
		);
		const revisionOrder =
			sliceJob.orderId != null
				? await resolved.db.query.orders.findFirst({
						where: eq(orders.id, sliceJob.orderId),
						columns: {
							id: true,
							userId: true,
							publicId: true,
							quoteId: true,
							status: true,
						},
					})
				: null;
		await validateSlicingInput(inputPath);

		await fs.mkdir(resolved.sliceOutputDir, { recursive: true });
		outputPath = path.resolve(
			resolved.sliceOutputDir,
			`model-${sliceJob.modelId}-job-${job.id}.gcode`
		);
		const slicerResult = await resolved.runPrusaSlicer(inputPath, outputPath, {
			timeoutMs: resolved.prusaTimeoutMs,
			infill: sliceJob.infill,
			extraArgs: resolved.prusaExtraArgs,
		});
		const parsed = await resolved.parseGcodeFile(outputPath);

		if (parsed.estimatedPrintTimeSeconds == null || parsed.filamentUsedGrams == null) {
			throw new Error(
				"Slice output did not contain the print-time and filament metrics needed for pricing."
			);
		}

		await withSqliteBusyTimeout(
			() =>
				resolved.db.transaction(async (tx) => {
					await tx.insert(sliceResults).values({
						quoteId: sliceJob.quoteId ?? null,
						jobId: job.id,
						estimatedPrintTimeSeconds: parsed.estimatedPrintTimeSeconds,
						estimatedPrintTimeLabel: parsed.estimatedPrintTimeLabel,
						filamentUsedMm: parsed.filamentUsedMm,
						filamentUsedGrams: parsed.filamentUsedGrams,
						filamentCost: parsed.filamentCost,
						metadataJson: JSON.stringify({
							parsed,
							slicer: {
								exitCode: slicerResult.exitCode,
								durationMs: slicerResult.durationMs,
								stdout: summarizeText(slicerResult.stdout, 2_000),
								stderr: summarizeText(slicerResult.stderr, 2_000),
							},
						}),
					});

					await tx
						.update(sliceJobs)
						.set({
							status: "completed",
							completedAt: new Date(),
							updatedAt: new Date(),
							lastError: null,
						})
						.where(eq(sliceJobs.id, job.id));

					if (sliceJob.quoteId != null) {
						await tx
							.update(quotes)
							.set({
								status: "quoted",
								statusMessage: null,
							})
							.where(eq(quotes.id, sliceJob.quoteId));

						if (revisionOrder) {
							const [revision] = await tx
								.insert(orderRevisions)
								.values({
									orderId: revisionOrder.id,
									uploadedByUserId: sliceJob.uploadedByUserId ?? null,
									message: sliceJob.revisionMessage?.trim() || null,
									fileId: sliceJob.modelId,
									createdAt: new Date(),
								})
								.returning({ id: orderRevisions.id });

							await tx
								.update(orders)
								.set(
									revisionOrder.status === "changes_requested"
										? {
												currentRevisionId: revision.id,
												status: "pending_review",
												adminStatusMessage: null,
											}
										: {
												currentRevisionId: revision.id,
											}
								)
								.where(eq(orders.id, revisionOrder.id));
						}
					}
				}),
			resolved,
			`persisting slice results for job ${job.id}`
		);

		if (revisionOrder?.status === "changes_requested") {
			await logAuditEvent({
				eventName: "order.status_changed",
				actorType: "system",
				targetUserId: revisionOrder.userId ?? undefined,
				orderId: revisionOrder.id,
				quoteId: revisionOrder.quoteId,
				severity: "info",
				message: `Order ${revisionOrder.publicId} returned to pending review after a revised file sliced successfully.`,
				metadata: {
					oldStatus: "changes_requested",
					newStatus: "pending_review",
				},
			});
		}

		resolved.logger.info(
			{
				jobId: job.id,
				quoteId: sliceJob.quoteId ?? undefined,
				modelId: sliceJob.modelId,
				outputPath,
				durationMs: Date.now() - startedAt,
			},
			"slicer_job.completed"
		);
	} catch (error) {
		const reason = getSafeFailureReason(error);
		await markQuoteNeedsReview(job, reason, resolved);
		resolved.logger.error(
			{
				err: error,
				jobId: job.id,
				quoteId: job.quoteId,
				outputPath: outputPath ?? undefined,
				durationMs: Date.now() - startedAt,
				errorReason: reason,
			},
			"slicer_job.failed"
		);
	}
}

async function validateSlicingInput(inputPath: string) {
	const stats = await fs.stat(inputPath);

	if (!stats.isFile()) {
		throw new Error("Stored model file is not a regular file.");
	}

	if (stats.size > maxUploadSizeBytes) {
		throw new Error("Stored model file exceeds the allowed size.");
	}
}

async function markQuoteNeedsReview(job: ClaimedJob, reason: string, deps: SlicerWorkerDeps) {
	const { db: database } = resolveWorkerDeps(deps);

	const order = job.orderId
		? await database.query.orders.findFirst({
				where: eq(orders.id, job.orderId),
				columns: {
					id: true,
					publicId: true,
					userId: true,
					quoteId: true,
				},
			})
		: null;

	await withSqliteBusyTimeout(
		() =>
			database.transaction(async (tx) => {
				await tx
					.update(sliceJobs)
					.set({
						status: "failed",
						lastError: reason,
						completedAt: new Date(),
						updatedAt: new Date(),
					})
					.where(eq(sliceJobs.id, job.id));

				if (job.quoteId != null) {
					await tx
						.update(quotes)
						.set({
							status: "needs_review",
							statusMessage: reason,
						})
						.where(eq(quotes.id, job.quoteId));
				}
			}),
		deps,
		`marking slice job ${job.id} for manual review`
	);

	if (order) {
		await logAuditEvent({
			eventName: "order.revision_slice_failed",
			actorType: "system",
			targetUserId: order.userId ?? undefined,
			orderId: order.id,
			quoteId: order.quoteId,
			modelId: job.modelId,
			severity: "warning",
			message: `Automatic slicing failed for a customer revision on order ${order.publicId}.`,
			metadata: {
				reason,
			},
		});
	}
}

async function failJob(job: ClaimedJob, reason: string, deps: SlicerWorkerDeps) {
	const { db: database } = resolveWorkerDeps(deps);

	await withSqliteBusyTimeout(
		() =>
			database
				.update(sliceJobs)
				.set({
					status: "failed",
					lastError: reason,
					completedAt: new Date(),
					updatedAt: new Date(),
				})
				.where(eq(sliceJobs.id, job.id)),
		deps,
		`marking slice job ${job.id} as failed`
	);
}

function getSafeFailureReason(error: unknown) {
	if (error instanceof PrusaSlicerError) {
		if (error.code === "TIMEOUT") {
			return "Automatic slicing timed out and needs manual review.";
		}

		return "Automatic slicing failed and needs manual review.";
	}

	return (
		summarizeText(error instanceof Error ? error.message : "Unknown slicing error", 180) ??
		"Automatic slicing failed and needs manual review."
	);
}

function parseExtraArgs(value: string | undefined) {
	if (!value?.trim()) {
		return [];
	}

	return value
		.split(" ")
		.map((part) => part.trim())
		.filter(Boolean);
}

function isSqliteBusyError(error: unknown) {
	if (!(error instanceof Error)) {
		return false;
	}

	const sqliteError = error as Error & {
		code?: string;
		extendedCode?: string;
		rawCode?: number;
		cause?: {
			code?: string;
			extendedCode?: string;
			rawCode?: number;
		};
	};

	return (
		sqliteError.code === "SQLITE_BUSY" ||
		sqliteError.extendedCode === "SQLITE_BUSY" ||
		sqliteError.rawCode === 5 ||
		sqliteError.cause?.code === "SQLITE_BUSY" ||
		sqliteError.cause?.extendedCode === "SQLITE_BUSY" ||
		sqliteError.cause?.rawCode === 5
	);
}

async function withSqliteBusyTimeout<T>(
	operation: () => Promise<T>,
	deps: SlicerWorkerDeps,
	description: string
) {
	const resolved = resolveWorkerDeps(deps);
	const deadline = Date.now() + Math.max(0, resolved.sqliteBusyTimeoutMs);
	const maxAttempts = Math.max(1, Math.floor(resolved.sqliteBusyMaxAttempts));
	const baseDelayMs = Math.max(1, resolved.sqliteBusyRetryDelayMs);
	const maxRetryDelayMs = Math.max(baseDelayMs, resolved.sqliteBusyMaxRetryDelayMs);
	let attempt = 0;

	while (true) {
		try {
			return await operation();
		} catch (error) {
			if (!isSqliteBusyError(error)) {
				throw error;
			}

			attempt += 1;
			const remainingMs = deadline - Date.now();

			if (attempt >= maxAttempts) {
				throw new Error(
					`Exceeded SQLite busy retry limit while ${description} after ${attempt} attempts`,
					{ cause: error }
				);
			}

			if (remainingMs <= 0) {
				throw new Error(
					`Timed out waiting for SQLite lock while ${description} after ${resolved.sqliteBusyTimeoutMs}ms`,
					{ cause: error }
				);
			}

			const exponentialDelayMs = Math.min(baseDelayMs * 2 ** (attempt - 1), maxRetryDelayMs);
			const delayMs = Math.max(1, Math.min(exponentialDelayMs, remainingMs));
			resolved.logger.warn(
				{
					attempt,
					delayMs,
					baseDelayMs,
					maxAttempts,
					remainingMs,
					description,
				},
				"slicer_worker.sqlite_busy_retry"
			);
			await sleep(delayMs);
		}
	}
}

function sleep(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

const entryHref = process.argv[1] ? pathToFileURL(process.argv[1]).href : null;
if (entryHref === import.meta.url) {
	void runSlicerWorkerLoop();
}
