import { browser } from "$app/environment";
import type { DBSchema, IDBPDatabase } from "idb";

type BlobRecord = {
	contentHash: string;
	blob: Blob;
	sizeBytes: number;
	lastAccessedAt: number;
};

type ModelRefRecord = {
	modelId: string;
	contentHash: string;
	originalFileName: string;
	lastAccessedAt: number;
};

interface FilesDbSchema extends DBSchema {
	blobs: {
		key: string;
		value: BlobRecord;
	};
	modelRefs: {
		key: string;
		value: ModelRefRecord;
	};
}

const DB_NAME = "files-db";
const DB_VERSION = 2;
const MAX_BLOB_COUNT = 40;
const MAX_TOTAL_BYTES = 250 * 1024 * 1024;

let dbPromise: Promise<IDBPDatabase<FilesDbSchema>> | null = null;

export async function getDB() {
	if (!browser) throw new Error("IndexedDB only available in browser");

	if (!dbPromise) {
		const { openDB } = await import("idb");
		dbPromise = openDB<FilesDbSchema>(DB_NAME, DB_VERSION, {
			upgrade(db) {
				for (const storeName of db.objectStoreNames) {
					db.deleteObjectStore(storeName);
				}

				db.createObjectStore("blobs", { keyPath: "contentHash" });
				db.createObjectStore("modelRefs", { keyPath: "modelId" });
			},
		});
	}

	return dbPromise;
}

async function pruneModelCache(db: IDBPDatabase<FilesDbSchema>) {
	const refs = await db.getAll("modelRefs");
	const blobs = await db.getAll("blobs");
	const referencedHashes = new Set(refs.map((ref) => ref.contentHash));

	for (const blob of blobs) {
		if (!referencedHashes.has(blob.contentHash)) {
			await db.delete("blobs", blob.contentHash);
		}
	}

	const remainingBlobs = (await db.getAll("blobs")).sort(
		(a, b) => a.lastAccessedAt - b.lastAccessedAt
	);
	let totalBytes = remainingBlobs.reduce((sum, blob) => sum + blob.sizeBytes, 0);

	while (remainingBlobs.length > MAX_BLOB_COUNT || totalBytes > MAX_TOTAL_BYTES) {
		const oldestBlob = remainingBlobs.shift();
		if (!oldestBlob) {
			break;
		}

		await db.delete("blobs", oldestBlob.contentHash);
		totalBytes -= oldestBlob.sizeBytes;

		const refsForBlob = refs.filter((ref) => ref.contentHash === oldestBlob.contentHash);
		for (const ref of refsForBlob) {
			await db.delete("modelRefs", ref.modelId);
		}
	}
}

export async function cacheModelFile(args: {
	modelId: string;
	contentHash: string;
	file: Blob;
	originalFileName: string;
}) {
	const db = await getDB();
	const now = Date.now();

	await db.put("blobs", {
		contentHash: args.contentHash,
		blob: args.file,
		sizeBytes: args.file.size,
		lastAccessedAt: now,
	});

	await db.put("modelRefs", {
		modelId: args.modelId,
		contentHash: args.contentHash,
		originalFileName: args.originalFileName,
		lastAccessedAt: now,
	});

	await pruneModelCache(db);
}

export async function getCachedModelFile(modelId: string) {
	const db = await getDB();
	const ref = await db.get("modelRefs", modelId);
	if (!ref) {
		return null;
	}

	const blobRecord = await db.get("blobs", ref.contentHash);
	if (!blobRecord) {
		await db.delete("modelRefs", modelId);
		return null;
	}

	const now = Date.now();
	await db.put("modelRefs", {
		...ref,
		lastAccessedAt: now,
	});
	await db.put("blobs", {
		...blobRecord,
		lastAccessedAt: now,
	});

	return {
		contentHash: ref.contentHash,
		originalFileName: ref.originalFileName,
		file: new File([blobRecord.blob], ref.originalFileName || modelId, {
			type: blobRecord.blob.type,
		}),
	};
}

export async function getCachedModelRef(modelId: string) {
	const db = await getDB();
	return db.get("modelRefs", modelId);
}
