import { and, desc, eq, or } from "drizzle-orm";
import { db } from "$lib/server/db";
import { auditEvents } from "$lib/server/db/schema";
import { logger } from "$lib/server/logger";

type AuditActorType = "user" | "admin" | "system";
type AuditSeverity = "info" | "warning" | "error";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

type AuditMetadata = Record<string, JsonValue | undefined> | null | undefined;

export type AuditEventInput = {
	eventName: string;
	actorType: AuditActorType;
	actorUserId?: string | null;
	targetUserId?: string | null;
	quoteId?: number | null;
	orderId?: number | null;
	modelId?: string | null;
	invoiceId?: string | null;
	severity: AuditSeverity;
	message: string;
	metadata?: AuditMetadata;
	requestId?: string | null;
};

const sensitiveKeyPattern =
	/(cookie|token|authorization|secret|password|session|api[-_]?key|stack|trace|request|body)/i;

export async function logAuditEvent(input: AuditEventInput) {
	const metadataJson = serializeAuditMetadata(input.metadata);

	try {
		await db.insert(auditEvents).values({
			createdAt: new Date(),
			eventName: input.eventName,
			actorType: input.actorType,
			actorUserId: input.actorUserId ?? null,
			targetUserId: input.targetUserId ?? null,
			quoteId: input.quoteId ?? null,
			orderId: input.orderId ?? null,
			modelId: input.modelId ?? null,
			invoiceId: input.invoiceId ?? null,
			severity: input.severity,
			message: sanitizeMessage(input.message),
			metadataJson,
			requestId: input.requestId ?? null,
		});
	} catch (error) {
		logger.error(
			{
				err: error,
				requestId: input.requestId ?? undefined,
				eventName: input.eventName,
				orderId: input.orderId ?? undefined,
				quoteId: input.quoteId ?? undefined,
				modelId: input.modelId ?? undefined,
				invoiceId: input.invoiceId ?? undefined,
			},
			"audit.write_failed"
		);
	}
}

export async function listAuditEventsForAdminOrder(orderId: number, quoteId?: number | null) {
	const whereClause =
		quoteId != null
			? or(eq(auditEvents.orderId, orderId), eq(auditEvents.quoteId, quoteId))
			: eq(auditEvents.orderId, orderId);

	return db.query.auditEvents.findMany({
		where: whereClause,
		orderBy: [desc(auditEvents.createdAt), desc(auditEvents.id)],
		with: {
			actorUser: {
				columns: {
					id: true,
					name: true,
					email: true,
				},
			},
			order: {
				columns: {
					publicId: true,
				},
			},
			quote: {
				columns: {
					publicId: true,
				},
			},
		},
	});
}

export async function listAuditEventsForAdminFeed(limit = 200) {
	return db.query.auditEvents.findMany({
		orderBy: [desc(auditEvents.createdAt), desc(auditEvents.id)],
		limit,
		with: {
			actorUser: {
				columns: {
					id: true,
					name: true,
					email: true,
				},
			},
			order: {
				columns: {
					publicId: true,
				},
			},
			quote: {
				columns: {
					publicId: true,
				},
			},
		},
	});
}

export async function hasAuditEvent(args: {
	eventName: string;
	orderId?: number | null;
	invoiceId?: string | null;
}) {
	const filters = [eq(auditEvents.eventName, args.eventName)];

	if (args.orderId != null) {
		filters.push(eq(auditEvents.orderId, args.orderId));
	}

	if (args.invoiceId != null) {
		filters.push(eq(auditEvents.invoiceId, args.invoiceId));
	}

	const existing = await db.query.auditEvents.findFirst({
		where: and(...filters),
		columns: { id: true },
	});

	return Boolean(existing);
}

function serializeAuditMetadata(metadata: AuditMetadata) {
	if (!metadata) {
		return null;
	}

	const sanitized = sanitizeValue(metadata, 0);
	if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
		return null;
	}

	return JSON.stringify(sanitized);
}

function sanitizeMessage(message: string) {
	const trimmed = message.trim();
	return trimmed.length <= 500 ? trimmed : `${trimmed.slice(0, 499)}…`;
}

function sanitizeValue(value: unknown, depth: number): JsonValue | undefined {
	if (value == null) {
		return null;
	}

	if (depth >= 4) {
		return "[Truncated]";
	}

	if (typeof value === "string") {
		return value.length <= 500 ? value : `${value.slice(0, 499)}…`;
	}

	if (typeof value === "number" || typeof value === "boolean") {
		return value;
	}

	if (value instanceof Date) {
		return value.toISOString();
	}

	if (Array.isArray(value)) {
		return value.slice(0, 25).map((entry) => sanitizeValue(entry, depth + 1) ?? null);
	}

	if (typeof value === "object") {
		const objectEntries = Object.entries(value as Record<string, unknown>);
		const sanitizedEntries = objectEntries.slice(0, 50).flatMap(([key, entryValue]) => {
			if (sensitiveKeyPattern.test(key)) {
				return [];
			}

			const sanitizedEntry = sanitizeValue(entryValue, depth + 1);
			return sanitizedEntry === undefined ? [] : ([[key, sanitizedEntry]] as const);
		});

		return Object.fromEntries(sanitizedEntries);
	}

	return String(value);
}
