import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileTypeFromBuffer } from "file-type";
import { sanitizeDisplayFilename } from "$lib/server/security/request";
import { getOrderPhotoStorageDir } from "$lib/server/paths";

const maxOrderPhotoSizeBytes = 10 * 1024 * 1024;
const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const extensionByMimeType = new Map([
	["image/jpeg", ".jpg"],
	["image/png", ".png"],
	["image/webp", ".webp"],
]);

export type StoredOrderPhoto = {
	storedFileName: string;
	originalFileName: string;
	contentType: string;
};

export async function saveOrderCompletionPhoto(orderPublicId: string, file: File) {
	if (file.size <= 0) {
		throw new Error("The uploaded photo is empty.");
	}

	if (file.size > maxOrderPhotoSizeBytes) {
		throw new Error("Completion photos must be 10 MB or smaller.");
	}

	const buffer = Buffer.from(await file.arrayBuffer());
	const detectedType = await fileTypeFromBuffer(buffer);
	const contentType = detectedType?.mime ?? file.type;

	if (!contentType || !allowedMimeTypes.has(contentType)) {
		throw new Error("Completion photos must be JPG, PNG, or WEBP images.");
	}

	const extension = extensionByMimeType.get(contentType);
	if (!extension) {
		throw new Error("Unsupported completion photo format.");
	}

	const storageDir = getOrderPhotoStorageDir();
	await fs.mkdir(storageDir, { recursive: true });

	const storedFileName = `${orderPublicId}-${randomUUID()}${extension}`;
	await fs.writeFile(path.join(storageDir, storedFileName), buffer);

	return {
		storedFileName,
		originalFileName: sanitizeDisplayFilename(file.name) || storedFileName,
		contentType,
	} satisfies StoredOrderPhoto;
}

export function getOrderCompletionPhotoPath(storedFileName: string) {
	return path.join(getOrderPhotoStorageDir(), path.basename(storedFileName));
}
