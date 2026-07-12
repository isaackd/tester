import type { RequestHandler } from "./$types";
import fs from "fs";
import { Readable } from "stream";
import { desc, eq } from "drizzle-orm";
import { logAuditEvent } from "$lib/server/audit";
import { auth } from "$lib/server/auth";
import { db } from "$lib/server/db";
import { orderRevisions, quotes } from "$lib/server/db/schema";
import { canAccessModelFile } from "$lib/server/models/access";
import { getStoredModelFilePath } from "$lib/server/models/storage";
import { getQuoteSessionToken, hashQuoteSessionToken } from "$lib/server/quote/session";
import { limitedJson, fileReadLimiter } from "$lib/server/security/rateLimit";
import { sanitizeDisplayFilename } from "$lib/server/security/request";

export const GET: RequestHandler = async (event) => {
	const limitedResponse = await limitedJson(
		event,
		fileReadLimiter,
		"Too many file requests. Please try again later.",
		{
			limiterName: "file_read",
			action: "model_file_download",
		}
	);
	if (limitedResponse) {
		return limitedResponse;
	}

	const { params, request, cookies } = event;
	const filename = params.filename;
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

	const filepath = getStoredModelFilePath(access.model.blobHash, access.model.blob.extension);

	if (!fs.existsSync(filepath)) {
		return new Response("File not found", { status: 404 });
	}

	const stat = fs.statSync(filepath);
	const stream = fs.createReadStream(filepath);
	const downloadName = sanitizeDisplayFilename(access.model.originalFileName);

	if (session?.user?.isAdmin) {
		const [relatedRevision, relatedQuote] = await Promise.all([
			db.query.orderRevisions.findFirst({
				where: eq(orderRevisions.fileId, access.model.id),
				orderBy: [desc(orderRevisions.createdAt), desc(orderRevisions.id)],
				with: {
					order: true,
				},
			}),
			db.query.quotes.findFirst({
				where: eq(quotes.modelId, access.model.id),
				orderBy: [desc(quotes.createdAt), desc(quotes.id)],
			}),
		]);

		await logAuditEvent({
			eventName: "admin.file.downloaded",
			actorType: "admin",
			actorUserId: session.user.id,
			targetUserId: relatedRevision?.order?.userId ?? relatedQuote?.userId ?? undefined,
			orderId: relatedRevision?.orderId,
			quoteId: relatedRevision?.order?.quoteId ?? relatedQuote?.id,
			modelId: access.model.id,
			severity: "info",
			message: `Admin downloaded model file ${downloadName}.`,
			metadata: {
				filename: downloadName,
				fileSizeBytes: stat.size,
			},
			requestId: event.locals.requestId,
		});
	}

	return new Response(Readable.toWeb(stream) as BodyInit, {
		headers: {
			"Content-Type": "application/octet-stream",
			"Content-Length": stat.size.toString(),
			"Content-Disposition": `attachment; filename="${downloadName}"`,
			"Cache-Control": "private, no-store",
			"X-Model-Content-Hash": access.model.blobHash,
			"X-Model-Original-File-Name": downloadName,
			"X-Content-Type-Options": "nosniff",
		},
	});
};
