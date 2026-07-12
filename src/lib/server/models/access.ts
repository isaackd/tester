import { db } from "$lib/server/db";
import { models, orderRevisions, orders, quotes } from "$lib/server/db/schema";
import { and, eq } from "drizzle-orm";

type AccessArgs = {
	modelId: string;
	userId?: string | null;
	isAdmin?: boolean;
	sessionTokenHash?: string | null;
};

export async function canAccessModelFile({
	modelId,
	userId = null,
	isAdmin = false,
	sessionTokenHash = null,
}: AccessArgs) {
	const model = await db.query.models.findFirst({
		where: eq(models.id, modelId),
		with: {
			blob: true,
		},
	});

	if (!model) {
		return { allowed: false as const, model: null };
	}

	if (isAdmin) {
		return { allowed: true as const, model };
	}

	if (model.uploadedByUserId && userId && model.uploadedByUserId === userId) {
		return { allowed: true as const, model };
	}

	if (model.uploadedByGuestId && sessionTokenHash && model.uploadedByGuestId === sessionTokenHash) {
		return { allowed: true as const, model };
	}

	if (!model.uploadedByUserId && !model.uploadedByGuestId) {
		return { allowed: true as const, model };
	}

	if (userId) {
		const relatedQuote = await db.query.quotes.findFirst({
			where: and(eq(quotes.modelId, modelId), eq(quotes.userId, userId)),
		});
		if (relatedQuote) {
			return { allowed: true as const, model };
		}

		const relatedRevision = await db.query.orderRevisions.findFirst({
			where: eq(orderRevisions.fileId, modelId),
			with: {
				order: true,
			},
		});

		if (relatedRevision?.order?.userId === userId) {
			return { allowed: true as const, model };
		}
	}

	if (sessionTokenHash) {
		const guestQuote = await db.query.quotes.findFirst({
			where: and(eq(quotes.modelId, modelId), eq(quotes.sessionTokenHash, sessionTokenHash)),
		});
		if (guestQuote) {
			return { allowed: true as const, model };
		}
	}

	return { allowed: false as const, model };
}

export async function canUseModelForQuoteCreation({
	modelId,
	userId = null,
	sessionTokenHash = null,
}: {
	modelId: string;
	userId?: string | null;
	sessionTokenHash?: string | null;
}) {
	const model = await db.query.models.findFirst({
		where: eq(models.id, modelId),
		with: {
			blob: true,
		},
	});

	if (!model) {
		return null;
	}

	if (userId && model.uploadedByUserId === userId) {
		return model;
	}

	if (!userId && sessionTokenHash && model.uploadedByGuestId === sessionTokenHash) {
		return model;
	}

	if (!model.uploadedByUserId && !model.uploadedByGuestId) {
		return model;
	}

	return null;
}
