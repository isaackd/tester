import path from "path";

function resolveStoragePath(
	envName: string,
	envValue: string | undefined,
	developmentDefault: string
) {
	if (envValue) {
		return path.resolve(envValue);
	}

	if (process.env.NODE_ENV !== "production") {
		return path.resolve(developmentDefault);
	}

	throw new Error(`Missing required storage configuration in production. Set ${envName}.`);
}

export function getModelStorageDir() {
	return resolveStoragePath(
		"PROTOMASS_MODEL_STORAGE_DIR",
		process.env.PROTOMASS_MODEL_STORAGE_DIR,
		".tmp"
	);
}

export function getThumbnailStorageDir() {
	return resolveStoragePath(
		"PROTOMASS_THUMBNAIL_DIR",
		process.env.PROTOMASS_THUMBNAIL_DIR,
		".thumbnails"
	);
}

export function getOrderPhotoStorageDir() {
	return resolveStoragePath(
		"PROTOMASS_ORDER_PHOTO_DIR",
		process.env.PROTOMASS_ORDER_PHOTO_DIR,
		".order-photos"
	);
}

export function getSliceOutputDir() {
	return resolveStoragePath(
		"PROTOMASS_SLICE_OUTPUT_DIR",
		process.env.PROTOMASS_SLICE_OUTPUT_DIR,
		path.join(".tmp", "slices")
	);
}
