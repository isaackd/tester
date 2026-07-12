import { stat, statfs, readdir } from "node:fs/promises";
import path from "node:path";
import { db } from "$lib/server/db";
import { modelBlobs, models, orderRevisions, orders, quotes } from "$lib/server/db/schema";
import { getModelStorageDir, getThumbnailStorageDir } from "$lib/server/paths";
import { eq } from "drizzle-orm";
import { getStoredModelFilePath, getStoredThumbnailPath } from "$lib/server/models/storage";

type BlobRow = typeof modelBlobs.$inferSelect;
type ModelRow = typeof models.$inferSelect;
type QuoteRow = typeof quotes.$inferSelect;

type ReportModel = {
	id: string;
	originalFileName: string;
	createdAt: Date;
};

type ReportQuote = {
	id: number;
	publicId: string;
	createdAt: Date;
};

type ReportOrder = {
	id: number;
	publicId: string;
	status: string | null;
	createdAt: Date;
};

type ReportRevisionOrder = {
	id: number;
	publicId: string;
	status: string | null;
	revisionId: number;
	createdAt: Date;
};

export type StorageReportBlob = {
	hash: string;
	extension: string;
	sizeBytes: number;
	createdAt: Date;
	modelFilePath: string;
	thumbnailPath: string;
	modelFileExists: boolean;
	thumbnailExists: boolean;
	thumbnailSizeBytes: number;
	models: ReportModel[];
	quotes: ReportQuote[];
	orders: ReportOrder[];
	revisionOrders: ReportRevisionOrder[];
	ageDays: number;
	totalFootprintBytes: number;
	isUnreferenced: boolean;
	hasOrders: boolean;
	hasQuotesOnly: boolean;
};

export type StorageReport = {
	disk: {
		inspectedPath: string;
		totalBytes: number;
		availableBytes: number;
		usedBytes: number;
		usedPercent: number;
	};
	storageTotals: {
		modelBytes: number;
		thumbnailBytes: number;
		combinedBytes: number;
		modelFileCount: number;
		thumbnailFileCount: number;
		blobCount: number;
		logicalModelCount: number;
		missingModelFileCount: number;
		missingThumbnailCount: number;
	};
	blobs: StorageReportBlob[];
};

async function getDirectoryStats(dirPath: string) {
	try {
		const entries = await readdir(dirPath, { withFileTypes: true });
		const fileEntries = entries.filter((entry) => entry.isFile());
		const stats = await Promise.all(
			fileEntries.map(async (entry) => stat(path.join(dirPath, entry.name)))
		);

		return {
			bytes: stats.reduce((sum, fileStat) => sum + fileStat.size, 0),
			fileCount: fileEntries.length,
		};
	} catch (error) {
		const maybeErr = error as NodeJS.ErrnoException;
		if (maybeErr.code === "ENOENT") {
			return {
				bytes: 0,
				fileCount: 0,
			};
		}

		throw error;
	}
}

function dedupeByKey<T>(items: T[], key: (item: T) => string | number) {
	const seen = new Set<string | number>();
	return items.filter((item) => {
		const itemKey = key(item);
		if (seen.has(itemKey)) {
			return false;
		}

		seen.add(itemKey);
		return true;
	});
}

function sortByCreatedAtAsc<T extends { createdAt: Date }>(items: T[]) {
	return items.toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

function ageInDays(createdAt: Date) {
	const ageMs = Date.now() - createdAt.getTime();
	return Math.max(0, Math.floor(ageMs / (1000 * 60 * 60 * 24)));
}

export async function getStorageReport(): Promise<StorageReport> {
	const inspectedPath = path.resolve(".");
	const [
		diskStats,
		modelDirStats,
		thumbnailDirStats,
		blobRows,
		modelRows,
		quoteRows,
		orderRows,
		revisionRows,
	] = await Promise.all([
		statfs(inspectedPath),
		getDirectoryStats(getModelStorageDir()),
		getDirectoryStats(getThumbnailStorageDir()),
		db.select().from(modelBlobs),
		db.select().from(models),
		db.select().from(quotes),
		db.select().from(orders),
		db
			.select({
				revisionId: orderRevisions.id,
				orderId: orderRevisions.orderId,
				fileId: orderRevisions.fileId,
				orderStatus: orders.status,
				orderCreatedAt: orders.createdAt,
			})
			.from(orderRevisions)
			.leftJoin(orders, eq(orderRevisions.orderId, orders.id)),
	]);

	const totalBytes = diskStats.bsize * diskStats.blocks;
	const availableBytes = diskStats.bsize * diskStats.bavail;
	const usedBytes = totalBytes - availableBytes;
	const usedPercent = totalBytes > 0 ? usedBytes / totalBytes : 0;

	const modelsByBlob = new Map<string, ModelRow[]>();
	for (const model of modelRows) {
		const existing = modelsByBlob.get(model.blobHash) ?? [];
		existing.push(model);
		modelsByBlob.set(model.blobHash, existing);
	}

	const quotesByModel = new Map<string, QuoteRow[]>();
	for (const quote of quoteRows) {
		const existing = quotesByModel.get(quote.modelId) ?? [];
		existing.push(quote);
		quotesByModel.set(quote.modelId, existing);
	}

	const ordersByQuote = new Map<number, (typeof orders.$inferSelect)[]>();
	for (const order of orderRows) {
		const existing = ordersByQuote.get(order.quoteId) ?? [];
		existing.push(order);
		ordersByQuote.set(order.quoteId, existing);
	}

	const revisionsByFile = new Map<
		string,
		{
			revisionId: number;
			orderId: number;
			orderStatus: string | null;
			orderCreatedAt: Date | null;
		}[]
	>();
	for (const revision of revisionRows) {
		const existing = revisionsByFile.get(revision.fileId) ?? [];
		existing.push(revision);
		revisionsByFile.set(revision.fileId, existing);
	}

	const blobs = await Promise.all(
		blobRows.map(async (blob) => {
			const linkedModels = sortByCreatedAtAsc(
				(modelsByBlob.get(blob.hash) ?? []).map((model) => ({
					id: model.id,
					originalFileName: model.originalFileName,
					createdAt: model.createdAt,
				}))
			);

			const linkedQuotes = sortByCreatedAtAsc(
				linkedModels.flatMap((model) =>
					(quotesByModel.get(model.id) ?? []).map((quote) => ({
						id: quote.id,
						publicId: quote.publicId,
						createdAt: quote.createdAt,
					}))
				)
			);

			const linkedOrders = dedupeByKey(
				sortByCreatedAtAsc(
					linkedQuotes.flatMap((quote) =>
						(ordersByQuote.get(quote.id) ?? []).map((order) => ({
							id: order.id,
							publicId: order.publicId,
							status: order.status,
							createdAt: order.createdAt,
						}))
					)
				),
				(order) => order.id
			);

			const linkedRevisionOrders = dedupeByKey(
				sortByCreatedAtAsc(
					linkedModels.flatMap((model) =>
						(revisionsByFile.get(model.id) ?? [])
							.filter((revision) => revision.orderCreatedAt)
							.map((revision) => ({
								id: revision.orderId,
								publicId: orderRows.find((order) => order.id === revision.orderId)?.publicId ?? "",
								status: revision.orderStatus,
								revisionId: revision.revisionId,
								createdAt: revision.orderCreatedAt as Date,
							}))
					)
				),
				(order) => order.revisionId
			);

			const modelFilePath = getStoredModelFilePath(blob.hash, blob.extension);
			const thumbnailPath = getStoredThumbnailPath(blob.hash);

			const [modelFileStat, thumbnailStat] = await Promise.all([
				stat(modelFilePath).catch((error: NodeJS.ErrnoException) =>
					error.code === "ENOENT" ? null : Promise.reject(error)
				),
				stat(thumbnailPath).catch((error: NodeJS.ErrnoException) =>
					error.code === "ENOENT" ? null : Promise.reject(error)
				),
			]);

			const modelFileExists = Boolean(modelFileStat?.isFile());
			const thumbnailExists = Boolean(thumbnailStat?.isFile());
			const modelFileSizeBytes = modelFileStat?.size ?? 0;
			const thumbnailSizeBytes = thumbnailStat?.size ?? 0;
			const totalFootprintBytes = modelFileSizeBytes + thumbnailSizeBytes;
			const hasOrders = linkedOrders.length > 0 || linkedRevisionOrders.length > 0;
			const hasQuotesOnly = !hasOrders && linkedQuotes.length > 0;
			const isUnreferenced =
				linkedModels.length === 0 &&
				linkedQuotes.length === 0 &&
				linkedOrders.length === 0 &&
				linkedRevisionOrders.length === 0;

			return {
				hash: blob.hash,
				extension: blob.extension,
				sizeBytes: blob.sizeBytes,
				createdAt: blob.createdAt,
				modelFilePath,
				thumbnailPath,
				modelFileExists,
				thumbnailExists,
				thumbnailSizeBytes,
				models: linkedModels,
				quotes: dedupeByKey(linkedQuotes, (quote) => quote.id),
				orders: linkedOrders,
				revisionOrders: linkedRevisionOrders,
				ageDays: ageInDays(blob.createdAt),
				totalFootprintBytes,
				isUnreferenced,
				hasOrders,
				hasQuotesOnly,
			} satisfies StorageReportBlob;
		})
	);

	const sortedBlobs = blobs.toSorted((a, b) => {
		if (b.totalFootprintBytes !== a.totalFootprintBytes) {
			return b.totalFootprintBytes - a.totalFootprintBytes;
		}

		return a.createdAt.getTime() - b.createdAt.getTime();
	});

	return {
		disk: {
			inspectedPath,
			totalBytes,
			availableBytes,
			usedBytes,
			usedPercent,
		},
		storageTotals: {
			modelBytes: modelDirStats.bytes,
			thumbnailBytes: thumbnailDirStats.bytes,
			combinedBytes: modelDirStats.bytes + thumbnailDirStats.bytes,
			modelFileCount: modelDirStats.fileCount,
			thumbnailFileCount: thumbnailDirStats.fileCount,
			blobCount: blobRows.length,
			logicalModelCount: modelRows.length,
			missingModelFileCount: sortedBlobs.filter((blob) => !blob.modelFileExists).length,
			missingThumbnailCount: sortedBlobs.filter((blob) => !blob.thumbnailExists).length,
		},
		blobs: sortedBlobs,
	};
}
