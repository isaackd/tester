import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { desc, eq } from "drizzle-orm";
import { hashPassword } from "@better-auth/utils/password";
import { createDb } from "$lib/server/db";
import { account, user } from "$lib/server/db/authSchema";
import {
	orderRevisions,
	orders,
	modelBlobs,
	models,
	quotes,
	sliceJobs,
} from "$lib/server/db/schema";
import { ORDER_STATUSES, type OrderStatus } from "$lib/orders/orderStatus";
import { getStoredModelFilePath } from "$lib/server/models/storage";
import { getE2ETestEnvironment } from "./testEnvironment";

const fixturePath = path.resolve("tests/assets/models/rounded_cube.obj");
const defaultPassword = "password123";

export type SeededUserCredentials = {
	email: string;
	password: string;
	name: string;
};

export type SeededOrder = {
	id: number;
	publicId: string;
	status: OrderStatus;
};

export type SeededOrderTransitionScenario = {
	admin: SeededUserCredentials;
	customer: SeededUserCredentials;
	orders: Record<OrderStatus, SeededOrder>;
};

export async function seedAdminOrderTransitionScenario(): Promise<SeededOrderTransitionScenario> {
	const db = createDb(getE2ETestEnvironment().dbUrl);
	const suffix = randomUUID().slice(0, 8);
	const admin = {
		email: `admin-${suffix}@example.test`,
		password: defaultPassword,
		name: "E2E Admin",
	};
	const customer = {
		email: `customer-${suffix}@example.test`,
		password: defaultPassword,
		name: "E2E Customer",
	};

	const adminUser = await seedCredentialUser(db, {
		...admin,
		isAdmin: true,
	});
	const customerUser = await seedCredentialUser(db, {
		...customer,
		isAdmin: false,
	});

	const seededOrders = {} as Record<OrderStatus, SeededOrder>;

	for (const status of ORDER_STATUSES) {
		const seededOrder = await seedOrder(db, {
			status,
			customerUserId: customerUser.id,
		});
		seededOrders[status] = seededOrder;
	}

	return {
		admin,
		customer,
		orders: seededOrders,
	};
}

export async function seedAdminManualReviewScenario() {
	const db = createDb(getE2ETestEnvironment().dbUrl);
	const suffix = randomUUID().slice(0, 8);
	const admin = {
		email: `admin-manual-${suffix}@example.test`,
		password: defaultPassword,
		name: "E2E Admin Manual",
	};
	const customer = {
		email: `customer-manual-${suffix}@example.test`,
		password: defaultPassword,
		name: "E2E Customer Manual",
	};

	const adminUser = await seedCredentialUser(db, {
		...admin,
		isAdmin: true,
	});
	const customerUser = await seedCredentialUser(db, {
		...customer,
		isAdmin: false,
	});

	const order = await seedOrder(db, {
		status: "pending_review",
		customerUserId: customerUser.id,
	});

	return {
		admin,
		customer,
		order,
		adminUserId: adminUser.id,
		customerUserId: customerUser.id,
	};
}

export async function seedAdminDashboardPaginationScenario(args?: {
	paymentPendingCount?: number;
	paidCount?: number;
	archivedCount?: number;
}) {
	const db = createDb(getE2ETestEnvironment().dbUrl);
	const suffix = randomUUID().slice(0, 8);
	const admin = {
		email: `admin-dashboard-${suffix}@example.test`,
		password: defaultPassword,
		name: "E2E Admin Dashboard",
	};
	const customer = {
		email: `customer-dashboard-${suffix}@example.test`,
		password: defaultPassword,
		name: "E2E Customer Dashboard",
	};

	const paymentPendingCount = args?.paymentPendingCount ?? 12;
	const paidCount = args?.paidCount ?? 12;
	const archivedCount = args?.archivedCount ?? 12;
	const paymentPendingStatuses: OrderStatus[] = ["pending_review", "changes_requested"];
	const paidStatuses: OrderStatus[] = ["pending", "printed", "pickup"];
	const archivedStatuses: OrderStatus[] = ["complete", "cancelled"];

	const adminUser = await seedCredentialUser(db, {
		...admin,
		isAdmin: true,
	});
	const customerUser = await seedCredentialUser(db, {
		...customer,
		isAdmin: false,
	});

	const paymentPendingOrders: SeededOrder[] = [];
	const paidOrders: SeededOrder[] = [];
	const archivedOrders: SeededOrder[] = [];
	const baseTimestamp = Date.now() - (paymentPendingCount + paidCount + archivedCount + 5) * 1000;
	let createdAtOffset = 0;

	function nextCreatedAt() {
		createdAtOffset += 1;
		return new Date(baseTimestamp + createdAtOffset * 1000);
	}

	for (let index = 0; index < paymentPendingCount; index += 1) {
		paymentPendingOrders.push(
			await seedOrder(db, {
				status: paymentPendingStatuses[index % paymentPendingStatuses.length],
				customerUserId: customerUser.id,
				createdAt: nextCreatedAt(),
			})
		);
	}

	for (let index = 0; index < paidCount; index += 1) {
		paidOrders.push(
			await seedOrder(db, {
				status: paidStatuses[index % paidStatuses.length],
				customerUserId: customerUser.id,
				createdAt: nextCreatedAt(),
			})
		);
	}

	for (let index = 0; index < archivedCount; index += 1) {
		archivedOrders.push(
			await seedOrder(db, {
				status: archivedStatuses[index % archivedStatuses.length],
				customerUserId: customerUser.id,
				createdAt: nextCreatedAt(),
			})
		);
	}

	return {
		admin,
		customer,
		adminUserId: adminUser.id,
		customerUserId: customerUser.id,
		paymentPendingOrders,
		paidOrders,
		archivedOrders,
	};
}

export async function insertCustomerRevisionForOrder(args: {
	orderPublicId: string;
	customerUserId: string;
	message?: string;
	fixtureName?: string;
	allowUnsupportedFixture?: boolean;
}) {
	const db = createDb(getE2ETestEnvironment().dbUrl);
	const fixture = path.resolve("tests/assets/models", args.fixtureName ?? "teddy.obj");
	if (/\.sldprt$/i.test(fixture) && !args.allowUnsupportedFixture) {
		throw new Error(
			".sldprt fixtures are invalid for e2e order revision flows. Use sliceable fixtures instead."
		);
	}
	const stagedModel = stageFixtureAsStoredModel(fixture);
	const modelId = randomUUID();
	const timestamp = new Date();

	const existingBlob = await db.query.modelBlobs.findFirst({
		where: eq(modelBlobs.hash, stagedModel.hash),
		columns: { hash: true },
	});

	if (!existingBlob) {
		await db.insert(modelBlobs).values({
			hash: stagedModel.hash,
			extension: stagedModel.extension,
			sizeBytes: stagedModel.sizeBytes,
			volumeMm3: 2_000,
			analysisJson: JSON.stringify({ volumeMm3: 2_000 }),
			createdAt: timestamp,
		});
	}

	await db.insert(models).values({
		id: modelId,
		originalFileName: path.basename(fixture),
		blobHash: stagedModel.hash,
		uploadedByGuestId: null,
		uploadedByUserId: args.customerUserId,
		createdAt: timestamp,
	});

	const orderRecord = await db.query.orders.findFirst({
		where: eq(orders.publicId, args.orderPublicId),
		with: {
			quote: {
				columns: {
					id: true,
					unit: true,
					material: true,
					infill: true,
				},
			},
		},
	});

	if (!orderRecord) {
		throw new Error(`Order ${args.orderPublicId} not found`);
	}

	await db
		.update(quotes)
		.set({
			modelId,
			status: "uploaded",
			statusMessage: null,
		})
		.where(eq(quotes.id, orderRecord.quote.id));

	await db.insert(sliceJobs).values({
		quoteId: orderRecord.quote.id,
		orderId: orderRecord.id,
		modelId,
		uploadedByUserId: args.customerUserId,
		revisionMessage: args.message?.trim() || "Updated the model based on the requested changes.",
		unit: orderRecord.quote.unit,
		material: orderRecord.quote.material,
		infill: orderRecord.quote.infill,
		status: "pending",
		manualReviewRequested: false,
		attempts: 0,
		lastError: null,
		claimedAt: null,
		completedAt: null,
		createdAt: timestamp,
		updatedAt: timestamp,
	});

	return {
		modelId,
		fileName: path.basename(fixture),
	};
}

export async function waitForOrderRevisionSlice(args: {
	orderPublicId: string;
	modelId: string;
	status: "completed" | "failed";
	timeoutMs?: number;
}) {
	const db = createDb(getE2ETestEnvironment().dbUrl);
	const timeoutMs = args.timeoutMs ?? 30_000;
	const startedAt = Date.now();

	while (Date.now() - startedAt < timeoutMs) {
		const orderRecord = await db.query.orders.findFirst({
			where: eq(orders.publicId, args.orderPublicId),
			columns: { quoteId: true },
		});

		if (!orderRecord) {
			throw new Error(`Order ${args.orderPublicId} not found`);
		}

		const job = await db.query.sliceJobs.findFirst({
			where: eq(sliceJobs.quoteId, orderRecord.quoteId),
			orderBy: [desc(sliceJobs.createdAt), desc(sliceJobs.id)],
		});

		if (job?.modelId === args.modelId && job.status === args.status) {
			return job;
		}

		await new Promise((resolve) => setTimeout(resolve, 250));
	}

	throw new Error(`Timed out waiting for slice job ${args.status} for ${args.orderPublicId}`);
}

export async function attachReusableInvoiceToOrder(args: {
	orderPublicId: string;
	pricedByUserId: string;
	totalCents?: number;
}) {
	const db = createDb(getE2ETestEnvironment().dbUrl);
	const timestamp = new Date();
	const totalCents = args.totalCents ?? 14900;

	await db
		.update(orders)
		.set({
			waveInvoiceId: `inv-${args.orderPublicId.toLowerCase()}`,
			waveInvoiceViewUrl: `https://example.test/invoices/${args.orderPublicId}`,
			invoiceStatus: "paid",
			pricingMode: "manual",
			materialSubtotalCents: 0,
			productionSubtotalCents: totalCents,
			feesSubtotalCents: 0,
			totalCents,
			pricedAt: timestamp,
			pricedByUserId: args.pricedByUserId,
			paidAt: timestamp,
		})
		.where(eq(orders.publicId, args.orderPublicId));
}

export async function getOrderRevisionState(orderPublicId: string) {
	const db = createDb(getE2ETestEnvironment().dbUrl);

	const order = await db.query.orders.findFirst({
		where: eq(orders.publicId, orderPublicId),
		columns: {
			id: true,
			status: true,
			currentRevisionId: true,
			approvedRevisionId: true,
		},
	});

	if (!order) {
		throw new Error(`Order ${orderPublicId} not found`);
	}

	const revisions = await db.query.orderRevisions.findMany({
		where: eq(orderRevisions.orderId, order.id),
		with: {
			file: true,
		},
	});

	return {
		status: order.status,
		currentRevisionId: order.currentRevisionId,
		approvedRevisionId: order.approvedRevisionId,
		revisions: revisions
			.sort((a, b) => {
				const aTime =
					a.createdAt instanceof Date ? a.createdAt.getTime() : new Date(a.createdAt).getTime();
				const bTime =
					b.createdAt instanceof Date ? b.createdAt.getTime() : new Date(b.createdAt).getTime();
				return aTime - bTime;
			})
			.map((revision) => ({
				id: revision.id,
				fileName: revision.file.originalFileName,
				message: revision.message,
			})),
	};
}

async function seedCredentialUser(
	db: ReturnType<typeof createDb>,
	args: SeededUserCredentials & { isAdmin: boolean }
) {
	const userId = randomUUID();
	const passwordHash = await hashPassword(args.password);
	const timestamp = new Date();

	await db.insert(user).values({
		id: userId,
		name: args.name,
		email: args.email,
		emailVerified: true,
		image: null,
		createdAt: timestamp,
		updatedAt: timestamp,
		isAdmin: args.isAdmin,
		waveCustomerId: null,
	});

	await db.insert(account).values({
		id: randomUUID(),
		accountId: userId,
		providerId: "credential",
		userId,
		password: passwordHash,
		accessToken: null,
		refreshToken: null,
		idToken: null,
		accessTokenExpiresAt: null,
		refreshTokenExpiresAt: null,
		scope: null,
		createdAt: timestamp,
		updatedAt: timestamp,
	});

	return { id: userId };
}

async function seedOrder(
	db: ReturnType<typeof createDb>,
	args: {
		status: OrderStatus;
		customerUserId: string;
		createdAt?: Date;
	}
): Promise<SeededOrder> {
	const stagedModel = stageFixtureAsStoredModel();
	const modelId = randomUUID();
	const quotePublicId = `Q-${randomUUID().slice(0, 8).toUpperCase()}`;
	const orderPublicId = `ORD-${randomUUID().slice(0, 8).toUpperCase()}`;
	const timestamp = args.createdAt ?? new Date();

	const existingBlob = await db.query.modelBlobs.findFirst({
		where: eq(modelBlobs.hash, stagedModel.hash),
		columns: { hash: true },
	});

	if (!existingBlob) {
		await db.insert(modelBlobs).values({
			hash: stagedModel.hash,
			extension: stagedModel.extension,
			sizeBytes: stagedModel.sizeBytes,
			volumeMm3: 1_000,
			analysisJson: JSON.stringify({ volumeMm3: 1_000 }),
			createdAt: timestamp,
		});
	}

	await db.insert(models).values({
		id: modelId,
		originalFileName: path.basename(fixturePath),
		blobHash: stagedModel.hash,
		uploadedByGuestId: null,
		uploadedByUserId: args.customerUserId,
		createdAt: timestamp,
	});

	const [quote] = await db
		.insert(quotes)
		.values({
			publicId: quotePublicId,
			modelId,
			userId: args.customerUserId,
			sessionTokenHash: null,
			status: "quoted",
			statusMessage: null,
			unit: "mm",
			material: "pla",
			finish: null,
			notes: null,
			infill: 15,
			quantity: 1,
			createdAt: timestamp,
		})
		.returning({ id: quotes.id });

	const isProductionStatus = ["pending", "printed", "pickup", "complete"].includes(args.status);
	const adminStatusMessage =
		args.status === "changes_requested"
			? "Please thicken the wall near the mounting tab before we proceed."
			: args.status === "cancelled"
				? "This order was cancelled for the admin workflow archive scenario."
				: null;

	const [orderRecord] = await db
		.insert(orders)
		.values({
			publicId: orderPublicId,
			quoteId: quote.id,
			userId: args.customerUserId,
			currentRevisionId: null,
			approvedRevisionId: null,
			adminStatusMessage,
			waveInvoiceId: null,
			waveInvoiceViewUrl: isProductionStatus
				? `https://example.test/invoices/${orderPublicId}`
				: null,
			invoiceStatus: isProductionStatus ? "paid" : null,
			pricingMode: isProductionStatus ? "manual" : null,
			materialSubtotalCents: isProductionStatus ? 0 : null,
			productionSubtotalCents: isProductionStatus ? 12500 : null,
			feesSubtotalCents: isProductionStatus ? 0 : null,
			totalCents: isProductionStatus ? 12500 : null,
			pricedAt: isProductionStatus ? timestamp : null,
			pricedByUserId: isProductionStatus ? args.customerUserId : null,
			paidAt: isProductionStatus ? timestamp : null,
			status: args.status,
			createdAt: timestamp,
		})
		.returning({ id: orders.id, publicId: orders.publicId });

	const [revision] = await db
		.insert(orderRevisions)
		.values({
			orderId: orderRecord.id,
			uploadedByUserId: args.customerUserId,
			message: "Original uploaded model",
			fileId: modelId,
			createdAt: timestamp,
		})
		.returning({ id: orderRevisions.id });

	await db
		.update(orders)
		.set({
			currentRevisionId: revision.id,
			approvedRevisionId: isProductionStatus ? revision.id : null,
		})
		.where(eq(orders.id, orderRecord.id));

	return {
		id: orderRecord.id,
		publicId: orderRecord.publicId,
		status: args.status,
	};
}

function stageFixtureAsStoredModel(sourcePath = fixturePath) {
	const buffer = fs.readFileSync(sourcePath);
	const extension = path.extname(sourcePath);
	const hash = createHash("sha256").update(buffer).digest("hex");
	const storedPath = getStoredModelFilePath(hash, extension);

	fs.mkdirSync(path.dirname(storedPath), { recursive: true });
	fs.copyFileSync(sourcePath, storedPath);

	return {
		hash,
		extension,
		sizeBytes: buffer.byteLength,
		storedPath,
	};
}
