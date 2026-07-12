import type { RequestHandler } from "@sveltejs/kit";
import { auth } from "$lib/server/auth";
import { getClientIp, getUserAgent } from "$lib/server/logger";
import { storeUploadedModel } from "$lib/server/models/storeUploadedModel";
import { maxUploadSizeBytes } from "$lib/server/models/uploadValidation";
import { getOrCreateQuoteSessionToken, hashQuoteSessionToken } from "$lib/server/quote/session";
import { limitedJson, uploadLimiter } from "$lib/server/security/rateLimit";
import { contentLengthExceeds, sameOriginJsonGuard } from "$lib/server/security/request";

export const POST: RequestHandler = async (event) => {
	const logger = event.locals.logger;
	const originError = sameOriginJsonGuard(event);
	if (originError) {
		return originError;
	}

	const limitedResponse = await limitedJson(event, uploadLimiter, undefined, {
		limiterName: "upload",
		action: "model_upload",
	});
	if (limitedResponse) {
		return limitedResponse;
	}

	const { request, cookies } = event;
	if (contentLengthExceeds(request, maxUploadSizeBytes + 1024 * 1024)) {
		return new Response(JSON.stringify({ success: false, error: "Uploaded file is too large." }), {
			status: 413,
			headers: { "Content-Type": "application/json" },
		});
	}

	const data = await request.formData();
	const file = data.get("file") as File | null;

	const session = await auth.api.getSession({
		headers: request.headers,
	});

	if (!file) {
		return new Response(JSON.stringify({ success: false, error: "No file uploaded" }), {
			status: 400,
			headers: { "Content-Type": "application/json" },
		});
	}

	try {
		const guestSessionToken = session?.user?.id ? null : getOrCreateQuoteSessionToken(cookies);
		const guestSessionHash = guestSessionToken ? hashQuoteSessionToken(guestSessionToken) : null;
		const model = await storeUploadedModel(file, session?.user?.id, guestSessionHash, {
			logger,
			requestId: event.locals.requestId,
		});

		return new Response(
			JSON.stringify({
				success: true,
				modelId: model.id,
				contentHash: model.contentHash,
				originalName: model.originalFileName,
				volume_mm3: model.volumeMm3,
				modelInfo: model.modelInfo,
				sizeBytes: model.sizeBytes,
				createdAt: model.createdAt,
			}),
			{ headers: { "Content-Type": "application/json" } }
		);
	} catch (error) {
		const errorMessage =
			error instanceof Error &&
			[
				"Unsupported file type",
				"Invalid file size",
				"File contents do not match extension",
				"Unexpected file contents",
				"Invalid file contents",
			].includes(error.message)
				? error.message
				: "Unable to process file";
		logger.warn(
			{
				err: error,
				requestId: event.locals.requestId,
				userId: session?.user?.id,
				filename: file.name,
				mimeType: file.type || undefined,
				fileSizeBytes: file.size,
				ip: getClientIp(event),
				userAgent: getUserAgent(event),
				reason: errorMessage,
			},
			"model.upload.failed"
		);
		return new Response(
			JSON.stringify({
				success: false,
				error: errorMessage,
			}),
			{
				status: errorMessage === "Unable to process file" ? 500 : 400,
				headers: { "Content-Type": "application/json" },
			}
		);
	}
};
