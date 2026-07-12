import { db } from "$lib/server/db";
import { orderRevisions, orders } from "$lib/server/db/schema";
import { isInvoicePaid } from "$lib/orders/orderDisplay";
import { findLatestQuoteSliceState } from "$lib/server/slicer/jobs";
import { checkAndUpdateInvoiceStatus } from "$lib/server/wave";
import { and, eq } from "drizzle-orm";

function flattenModelWithBlob<
	T extends { blob: { volumeMm3: number; analysisJson: string | null } },
>(model: T) {
	return {
		...model,
		volumeMm3: model.blob.volumeMm3,
		analysisJson: model.blob.analysisJson,
	};
}

function toOrderLookup(where: number | string) {
	return typeof where === "number" ? eq(orders.id, where) : eq(orders.publicId, where);
}

export async function createOrderRevision(args: {
	orderId: number;
	fileId: string;
	uploadedByUserId?: string | null;
	message?: string | null;
	promoteToCurrent?: boolean;
}) {
	const [revision] = await db
		.insert(orderRevisions)
		.values({
			orderId: args.orderId,
			fileId: args.fileId,
			uploadedByUserId: args.uploadedByUserId ?? null,
			message: args.message?.trim() || null,
			createdAt: new Date(),
		})
		.returning({ id: orderRevisions.id });

	if (args.promoteToCurrent ?? true) {
		await db
			.update(orders)
			.set({
				currentRevisionId: revision.id,
			})
			.where(eq(orders.id, args.orderId));
	}

	return revision.id;
}

export async function ensureOrderRevisionState(orderIdOrPublicId: number | string) {
	const order = await db.query.orders.findFirst({
		where: toOrderLookup(orderIdOrPublicId),
		with: {
			quote: true,
		},
	});

	if (!order) {
		return null;
	}

	let currentRevisionId = order.currentRevisionId;
	let approvedRevisionId = order.approvedRevisionId;

	if (!currentRevisionId) {
		currentRevisionId = await createOrderRevision({
			orderId: order.id,
			fileId: order.quote.modelId,
			uploadedByUserId: order.userId,
			message: "Original uploaded model",
		});
	}

	if (
		!approvedRevisionId &&
		(order.waveInvoiceId || order.pricedAt) &&
		["pending", "printed", "pickup", "complete"].includes(order.status ?? "")
	) {
		approvedRevisionId = currentRevisionId;

		await db
			.update(orders)
			.set({
				approvedRevisionId,
			})
			.where(eq(orders.id, order.id));
	}

	return {
		currentRevisionId,
		approvedRevisionId,
	};
}

export async function getOrderForDisplay(orderIdOrPublicId: number | string) {
	await ensureOrderRevisionState(orderIdOrPublicId);

	const order = await db.query.orders.findFirst({
		where: toOrderLookup(orderIdOrPublicId),
		with: {
			user: true,
			quote: {
				with: {
					model: {
						with: {
							blob: true,
						},
					},
				},
			},
			currentRevision: {
				with: {
					file: {
						with: {
							blob: true,
						},
					},
					uploadedBy: true,
				},
			},
			approvedRevision: {
				with: {
					file: {
						with: {
							blob: true,
						},
					},
					uploadedBy: true,
				},
			},
			revisions: {
				with: {
					file: {
						with: {
							blob: true,
						},
					},
					uploadedBy: true,
				},
			},
		},
	});

	if (!order) {
		return null;
	}

	const revisions = [...order.revisions].sort((a, b) => {
		const aTime =
			a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
		const bTime =
			b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
		return aTime - bTime;
	});

	const quoteModel = flattenModelWithBlob(order.quote.model);
	const currentRevision = order.currentRevision
		? {
				...order.currentRevision,
				file: flattenModelWithBlob(order.currentRevision.file),
			}
		: null;
	const approvedRevision = order.approvedRevision
		? {
				...order.approvedRevision,
				file: flattenModelWithBlob(order.approvedRevision.file),
			}
		: null;
	const flattenedRevisions = revisions.map((revision) => ({
		...revision,
		file: flattenModelWithBlob(revision.file),
	}));
	const activeModel = currentRevision?.file ?? quoteModel;
	const latestSliceState = await findLatestQuoteSliceState(
		{
			modelId: activeModel.id,
			unit: order.quote.unit,
			material: order.quote.material,
			infill: order.quote.infill,
		},
		order.quoteId
	);

	return {
		...order,
		quote: {
			...order.quote,
			model: quoteModel,
		},
		sliceMetrics: latestSliceState.result
			? {
					estimatedPrintTimeSeconds: latestSliceState.result.estimatedPrintTimeSeconds,
					filamentUsedGrams: latestSliceState.result.filamentUsedGrams,
				}
			: null,
		currentRevision,
		approvedRevision,
		revisions: flattenedRevisions,
		activeModel,
	};
}

export async function getOrderForDisplayWithFreshInvoiceStatus(
	orderIdOrPublicId: number | string,
	context?: { requestId?: string }
) {
	let order = await getOrderForDisplay(orderIdOrPublicId);

	if (!order) {
		return null;
	}

	if (order.waveInvoiceId && !isInvoicePaid(order.invoiceStatus)) {
		await checkAndUpdateInvoiceStatus(order, {
			requestId: context?.requestId,
		});
		order = await getOrderForDisplay(order.id);
	}

	return order;
}

export async function canCustomerUploadRevision(
	orderIdOrPublicId: number | string,
	userId: string
) {
	await ensureOrderRevisionState(orderIdOrPublicId);

	const order = await db.query.orders.findFirst({
		where: and(toOrderLookup(orderIdOrPublicId), eq(orders.userId, userId)),
		with: {
			quote: {
				columns: {
					status: true,
				},
			},
		},
	});

	if (!order) {
		return { allowed: false, reason: "Order not found" as const };
	}

	if (order.waveInvoiceId || order.approvedRevisionId || order.pricedAt) {
		return { allowed: false, reason: "Uploads are locked after order pricing" as const };
	}

	if (order.quote.status === "uploaded" || order.quote.status === "slicing") {
		return { allowed: false, reason: "A revision is already being processed" as const };
	}

	return { allowed: true as const, reason: null };
}
