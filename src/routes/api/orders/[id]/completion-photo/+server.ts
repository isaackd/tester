import fs from "node:fs/promises";
import { error } from "@sveltejs/kit";
import { and, eq } from "drizzle-orm";
import { auth } from "$lib/server/auth";
import { db } from "$lib/server/db";
import { orders } from "$lib/server/db/schema";
import { getOrderCompletionPhotoPath } from "$lib/server/orderPhotos";

export async function GET(event) {
	const session = await auth.api.getSession({
		headers: event.request.headers,
	});

	if (!session?.user?.id) {
		throw error(401, "Unauthorized");
	}

	const orderPublicId = event.params.id.trim();
	if (!orderPublicId) {
		throw error(400, "Invalid order ID");
	}

	const orderRecord = await db.query.orders.findFirst({
		where: session.user.isAdmin
			? eq(orders.publicId, orderPublicId)
			: and(eq(orders.publicId, orderPublicId), eq(orders.userId, session.user.id)),
		columns: {
			completionPhotoPath: true,
			completionPhotoContentType: true,
			completionPhotoOriginalName: true,
		},
	});

	if (!orderRecord?.completionPhotoPath || !orderRecord.completionPhotoContentType) {
		throw error(404, "Completion photo not found");
	}

	let imageBuffer: Buffer;

	try {
		imageBuffer = await fs.readFile(getOrderCompletionPhotoPath(orderRecord.completionPhotoPath));
	} catch {
		throw error(404, "Completion photo not found");
	}

	return new Response(new Uint8Array(imageBuffer), {
		headers: {
			"Content-Type": orderRecord.completionPhotoContentType,
			"Cache-Control": "private, max-age=3600",
		},
	});
}
