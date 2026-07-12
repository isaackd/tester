import type { RequestHandler } from "./$types";
import fs from "fs";
import { Readable } from "stream";
import { auth } from "$lib/server/auth";
import { canAccessModelFile } from "$lib/server/models/access";
import { getStoredThumbnailPath } from "$lib/server/models/storage";
import { getQuoteSessionToken, hashQuoteSessionToken } from "$lib/server/quote/session";
import { limitedJson, fileReadLimiter } from "$lib/server/security/rateLimit";

export const GET: RequestHandler = async (event) => {
	const limitedResponse = await limitedJson(
		event,
		fileReadLimiter,
		"Too many thumbnail requests. Please try again later.",
		{
			limiterName: "file_read",
			action: "model_thumbnail_fetch",
		}
	);
	if (limitedResponse) {
		return limitedResponse;
	}

	const { params, request, cookies } = event;
	const filename = params.modelId;
	const session = await auth.api.getSession({
		headers: request.headers,
	});
	const guestToken = getQuoteSessionToken(cookies);
	const guestTokenHash = guestToken ? hashQuoteSessionToken(guestToken) : null;
	const access = await canAccessModelFile({
		modelId: filename,
		userId: session?.user?.id,
		isAdmin: Boolean(session?.user?.isAdmin),
		sessionTokenHash: guestTokenHash,
	});

	if (!access.allowed || !access.model) {
		return new Response("Forbidden", { status: 403 });
	}

	const filepath = getStoredThumbnailPath(access.model.blobHash);

	if (!fs.existsSync(filepath)) {
		return new Response("File not found", { status: 404 });
	}

	const stat = fs.statSync(filepath);
	const stream = fs.createReadStream(filepath);

	return new Response(Readable.toWeb(stream) as BodyInit, {
		headers: {
			"Content-Type": "image/png",
			"Content-Length": stat.size.toString(),
			"Cache-Control": "private, no-store",
			"X-Content-Type-Options": "nosniff",
		},
	});
};
