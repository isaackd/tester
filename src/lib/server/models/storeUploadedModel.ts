import { createHash, randomUUID } from "crypto";
import fs from "fs";
import type { Logger } from "pino";
import path from "path";
import { db } from "$lib/server/db";
import { modelBlobs, models } from "$lib/server/db/schema";
import { logAuditEvent } from "$lib/server/audit";
import { logger as baseLogger, runLoggedDbOperation, summarizeText } from "$lib/server/logger";
import { getModelStorageDir, getThumbnailStorageDir } from "$lib/server/paths";
import { getModelInfo } from "$lib/server/slicer";
import type { ModelInfo } from "$lib/server/slicer/modelInfo";
import { generateThumbnail } from "$lib/server/thumbnail";
import { eq } from "drizzle-orm";
import { getStoredModelFilePath, getStoredThumbnailPath } from "./storage";
import { validateUploadedModelFile } from "./uploadValidation";

export type StoredUploadedModel = {
	id: string;
	contentHash: string;
	originalFileName: string;
	volumeMm3: number;
	modelInfo: ModelInfo;
	sizeBytes: number;
	createdAt: number;
};

export async function storeUploadedModel(
	file: File,
	uploadedByUserId?: string | null,
	uploadedByGuestId?: string | null,
	options?: { logger?: Logger; requestId?: string }
) {
	const logger = options?.logger ?? baseLogger;
	const modelId = randomUUID();
	const startedAt = Date.now();
	const tempDir = getModelStorageDir();
	if (!fs.existsSync(tempDir)) {
		fs.mkdirSync(tempDir, { recursive: true });
	}

	const { buffer, normalizedFileName, extension } = await validateUploadedModelFile(file);
	const contentHash = createHash("sha256").update(buffer).digest("hex");
	const filePath = getStoredModelFilePath(contentHash, extension);
	const uploadFields = {
		userId: uploadedByUserId ?? undefined,
		modelId,
		filename: normalizedFileName,
		extension,
		mimeType: file.type || undefined,
		fileSizeBytes: file.size,
		fileHash: contentHash,
	};

	logger.info(uploadFields, "model.upload.started");

	let blob = await runLoggedDbOperation(logger, { operation: "select", table: "model_blobs" }, () =>
		db.query.modelBlobs.findFirst({
			where: eq(modelBlobs.hash, contentHash),
		})
	);

	let modelInfo: ModelInfo;

	try {
		if (!blob) {
			fs.writeFileSync(filePath, buffer);
			const analysisStartedAt = Date.now();
			logger.info(uploadFields, "model.analysis.started");

			try {
				modelInfo = await getModelInfo(filePath, {
					logger,
					modelId,
					fileHash: contentHash,
				});
			} catch (err) {
				logger.error(
					{
						err,
						...uploadFields,
						durationMs: Date.now() - analysisStartedAt,
					},
					"model.analysis.failed"
				);
				await logAuditEvent({
					eventName: "model.analysis.failed",
					actorType: uploadedByUserId ? "user" : "system",
					actorUserId: uploadedByUserId ?? null,
					severity: "error",
					message: `Model analysis failed for ${normalizedFileName}.`,
					metadata: {
						pendingModelId: modelId,
						filename: normalizedFileName,
						extension,
						fileSizeBytes: file.size,
						durationMs: Date.now() - analysisStartedAt,
					},
					requestId: options?.requestId,
				});
				fs.rmSync(filePath, { force: true });
				throw new Error("Unable to process file");
			}

			logger.info(
				{
					...uploadFields,
					durationMs: Date.now() - analysisStartedAt,
				},
				"model.analysis.completed"
			);
			await logAuditEvent({
				eventName: "model.analysis.completed",
				actorType: uploadedByUserId ? "user" : "system",
				actorUserId: uploadedByUserId ?? null,
				severity: "info",
				message: `Model analysis completed for ${normalizedFileName}.`,
				metadata: {
					pendingModelId: modelId,
					filename: normalizedFileName,
					extension,
					fileSizeBytes: file.size,
					durationMs: Date.now() - analysisStartedAt,
					volumeMm3: modelInfo.volume,
				},
				requestId: options?.requestId,
			});

			try {
				await runLoggedDbOperation(logger, { operation: "insert", table: "model_blobs" }, () =>
					db.insert(modelBlobs).values({
						hash: contentHash,
						extension,
						sizeBytes: buffer.byteLength,
						volumeMm3: modelInfo.volume,
						analysisJson: JSON.stringify(modelInfo),
						createdAt: new Date(),
					})
				);
			} catch (error) {
				blob = await runLoggedDbOperation(
					logger,
					{ operation: "select", table: "model_blobs" },
					() =>
						db.query.modelBlobs.findFirst({
							where: eq(modelBlobs.hash, contentHash),
						})
				);

				if (!blob) {
					throw error;
				}
			}

			blob = await runLoggedDbOperation(logger, { operation: "select", table: "model_blobs" }, () =>
				db.query.modelBlobs.findFirst({
					where: eq(modelBlobs.hash, contentHash),
				})
			);
		} else {
			if (!fs.existsSync(filePath)) {
				fs.writeFileSync(filePath, buffer);
			}

			if (blob.analysisJson) {
				modelInfo = JSON.parse(blob.analysisJson) as ModelInfo;
			} else {
				const analysisStartedAt = Date.now();
				logger.info(uploadFields, "model.analysis.started");
				try {
					modelInfo = await getModelInfo(filePath, {
						logger,
						modelId,
						fileHash: contentHash,
					});
				} catch (err) {
					logger.error(
						{
							err,
							...uploadFields,
							durationMs: Date.now() - analysisStartedAt,
						},
						"model.analysis.failed"
					);
					await logAuditEvent({
						eventName: "model.analysis.failed",
						actorType: uploadedByUserId ? "user" : "system",
						actorUserId: uploadedByUserId ?? null,
						severity: "error",
						message: `Model analysis failed for ${normalizedFileName}.`,
						metadata: {
							pendingModelId: modelId,
							filename: normalizedFileName,
							extension,
							fileSizeBytes: file.size,
							durationMs: Date.now() - analysisStartedAt,
						},
						requestId: options?.requestId,
					});
					throw err;
				}
				logger.info(
					{
						...uploadFields,
						durationMs: Date.now() - analysisStartedAt,
					},
					"model.analysis.completed"
				);
				await logAuditEvent({
					eventName: "model.analysis.completed",
					actorType: uploadedByUserId ? "user" : "system",
					actorUserId: uploadedByUserId ?? null,
					severity: "info",
					message: `Model analysis completed for ${normalizedFileName}.`,
					metadata: {
						pendingModelId: modelId,
						filename: normalizedFileName,
						extension,
						fileSizeBytes: file.size,
						durationMs: Date.now() - analysisStartedAt,
						volumeMm3: modelInfo.volume,
					},
					requestId: options?.requestId,
				});
			}
		}

		await runLoggedDbOperation(logger, { operation: "insert", table: "models" }, () =>
			db.insert(models).values({
				id: modelId,
				blobHash: contentHash,
				originalFileName: normalizedFileName,
				uploadedByGuestId: uploadedByGuestId ?? null,
				uploadedByUserId: uploadedByUserId ?? null,
				createdAt: new Date(),
			})
		);

		const thumbnailDir = getThumbnailStorageDir();
		if (!fs.existsSync(thumbnailDir)) {
			fs.mkdirSync(thumbnailDir, { recursive: true });
		}

		const thumbnailPath = getStoredThumbnailPath(contentHash);
		if (!fs.existsSync(thumbnailPath)) {
			const thumbnailStartedAt = Date.now();
			logger.info(uploadFields, "model.thumbnail.started");
			try {
				await generateThumbnail(filePath, thumbnailPath, {
					logger,
					commandName: "generate-thumbnail",
					modelId,
					fileHash: contentHash,
				});
				logger.info(
					{
						...uploadFields,
						durationMs: Date.now() - thumbnailStartedAt,
					},
					"model.thumbnail.completed"
				);
			} catch (thumbnailError) {
				logger.warn(
					{
						err: thumbnailError,
						...uploadFields,
						durationMs: Date.now() - thumbnailStartedAt,
						stderrSummary:
							thumbnailError instanceof Error
								? summarizeText(thumbnailError.message, 400)
								: undefined,
					},
					"model.thumbnail.failed"
				);
				await logAuditEvent({
					eventName: "model.thumbnail.failed",
					actorType: uploadedByUserId ? "user" : "system",
					actorUserId: uploadedByUserId ?? null,
					modelId,
					severity: "warning",
					message: `Thumbnail generation failed for ${normalizedFileName}.`,
					metadata: {
						filename: normalizedFileName,
						extension,
						fileSizeBytes: file.size,
						durationMs: Date.now() - thumbnailStartedAt,
					},
					requestId: options?.requestId,
				});
			}
		}

		logger.info(
			{
				...uploadFields,
				durationMs: Date.now() - startedAt,
			},
			"model.upload.completed"
		);
		await logAuditEvent({
			eventName: "model.upload.completed",
			actorType: uploadedByUserId ? "user" : "system",
			actorUserId: uploadedByUserId ?? null,
			modelId,
			severity: "info",
			message: `Model upload completed for ${normalizedFileName}.`,
			metadata: {
				filename: normalizedFileName,
				extension,
				fileSizeBytes: file.size,
				durationMs: Date.now() - startedAt,
				volumeMm3: modelInfo.volume,
			},
			requestId: options?.requestId,
		});

		return {
			id: modelId,
			contentHash,
			originalFileName: normalizedFileName,
			volumeMm3: modelInfo.volume,
			modelInfo,
			sizeBytes: file.size,
			createdAt: Date.now(),
		} satisfies StoredUploadedModel;
	} catch (err) {
		logger.error(
			{
				err,
				...uploadFields,
				durationMs: Date.now() - startedAt,
			},
			"model.upload.failed"
		);
		throw err;
	}
}
