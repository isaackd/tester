import { form } from "$app/server";
import z from "zod";
import { storeUploadedModel } from "$lib/server/models/storeUploadedModel";

export const uploadModel = form(
	z.object({
		file: z.file(),
	}),
	async ({ file }) => {
		if (!file) {
			return { error: "No file uploaded" };
		}

		try {
			const model = await storeUploadedModel(file);

			return {
				success: true,
				modelId: model.id,
				contentHash: model.contentHash,
				originalName: model.originalFileName,
				volume_mm3: model.volumeMm3,
				sizeBytes: model.sizeBytes,
				createdAt: model.createdAt,
			};
		} catch (e) {
			return {
				success: false,
				error: e instanceof Error ? e.message : "Unable to process file",
			};
		}
	}
);
