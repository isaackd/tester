import path from "path";
import { getModelStorageDir, getThumbnailStorageDir } from "$lib/server/paths";

export function getStoredModelFileName(hash: string, extension: string) {
	return `${hash}${extension}`;
}

export function getStoredModelFilePath(hash: string, extension: string) {
	return path.join(getModelStorageDir(), getStoredModelFileName(hash, extension));
}

export function getStoredThumbnailPath(hash: string) {
	return path.join(getThumbnailStorageDir(), `${hash}.png`);
}
