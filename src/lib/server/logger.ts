import type { RequestEvent } from "@sveltejs/kit";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pino, { type Logger } from "pino";

const env = process.env.NODE_ENV ?? "development";
const isDev = env === "development";
const version = readPackageVersion();

const redactPaths = [
	"password",
	"token",
	"accessToken",
	"refreshToken",
	"resetToken",
	"authorization",
	"cookie",
	"set-cookie",
	"session",
	"apiKey",
	"secret",
	"headers.authorization",
	"headers.cookie",
	"headers.set-cookie",
	"req.headers.authorization",
	"req.headers.cookie",
	"req.headers.set-cookie",
	"request.headers.authorization",
	"request.headers.cookie",
	"request.headers.set-cookie",
	"body.password",
	"body.token",
	"body.accessToken",
	"body.refreshToken",
	"body.resetToken",
	"body.authorization",
	"body.cookie",
	"body.session",
	"body.apiKey",
	"body.secret",
	"*.password",
	"*.token",
	"*.accessToken",
	"*.refreshToken",
	"*.resetToken",
	"*.authorization",
	"*.cookie",
	"*.set-cookie",
	"*.session",
	"*.apiKey",
	"*.secret",
];

export const slowQueryThresholdMs = isDev ? 100 : 500;

export const logger = pino({
	level: process.env.LOG_LEVEL ?? (isDev ? "debug" : "info"),
	base: {
		app: "protomass3d",
		env,
		...(version ? { version } : {}),
	},
	redact: {
		paths: redactPaths,
		censor: "[Redacted]",
	},
	transport: isDev
		? {
				target: "pino-pretty",
				options: {
					colorize: true,
					translateTime: "SYS:standard",
					ignore: "pid,hostname",
					singleLine: false,
				},
			}
		: undefined,
});

export function createRequestId() {
	return randomUUID();
}

export function getEnvironment() {
	return env;
}

export function hashValue(value: string | null | undefined) {
	if (!value) {
		return null;
	}

	return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

export function normalizeEmail(email: string | null | undefined) {
	const normalized = email?.trim().toLowerCase();
	return normalized ? normalized : null;
}

export function summarizeText(value: string | null | undefined, maxLength = 240) {
	const trimmed = value?.trim();
	if (!trimmed) {
		return undefined;
	}

	if (trimmed.length <= maxLength) {
		return trimmed;
	}

	return `${trimmed.slice(0, maxLength - 1)}…`;
}

export function getClientIp(event: Pick<RequestEvent, "request" | "getClientAddress">) {
	const forwarded = event.request.headers.get("x-forwarded-for");
	if (forwarded) {
		return forwarded.split(",")[0]?.trim() || undefined;
	}

	const realIp = event.request.headers.get("x-real-ip");
	if (realIp) {
		return realIp.trim();
	}

	try {
		return event.getClientAddress();
	} catch {
		return undefined;
	}
}

export function getUserAgent(event: Pick<RequestEvent, "request">) {
	return event.request.headers.get("user-agent") ?? undefined;
}

export function getContentLength(headers: Headers) {
	const value = headers.get("content-length");
	if (!value) {
		return undefined;
	}

	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : undefined;
}

export function createRequestLogger(base: Logger, requestId: string, userId?: string | null) {
	return userId ? base.child({ requestId, userId }) : base.child({ requestId });
}

export async function runLoggedDbOperation<T>(
	baseLogger: Logger,
	details: { operation: string; table?: string },
	operation: () => Promise<T>
) {
	const startedAt = Date.now();

	try {
		const result = await operation();
		const durationMs = Date.now() - startedAt;

		if (durationMs >= slowQueryThresholdMs) {
			baseLogger.warn(
				{
					operation: details.operation,
					table: details.table,
					durationMs,
				},
				"db.query.slow"
			);
		}

		return result;
	} catch (err) {
		baseLogger.error(
			{
				err,
				operation: details.operation,
				table: details.table,
				durationMs: Date.now() - startedAt,
			},
			"db.error"
		);
		throw err;
	}
}

function readPackageVersion() {
	try {
		const packageJsonPath = path.resolve(process.cwd(), "package.json");
		const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8")) as {
			version?: string;
		};

		return packageJson.version;
	} catch {
		return undefined;
	}
}
