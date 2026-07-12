import { Shippo } from "shippo";
import { ShippoCore } from "shippo/core.js";

const DEFAULT_TIMEOUT_MS = 10_000;

function getRawShippoToken() {
	const rawToken = process.env.SHIPPO_TOKEN ?? process.env.SHIPPO_API_KEY;

	if (!rawToken) {
		throw new Error("Missing SHIPPO_TOKEN environment variable.");
	}

	return rawToken.trim();
}

export function normalizeShippoAuthToken(token: string) {
	const trimmed = token.trim();

	if (!trimmed) {
		throw new Error("Shippo token is empty.");
	}

	return trimmed.startsWith("ShippoToken ") ? trimmed : `ShippoToken ${trimmed}`;
}

export function isShippoTestToken(token = getRawShippoToken()) {
	const normalized = token.startsWith("ShippoToken ") ? token.slice("ShippoToken ".length) : token;
	return normalized.startsWith("shippo_test_");
}

export function getShippoServerClient() {
	const rawToken = getRawShippoToken();

	return new ShippoCore({
		apiKeyHeader: normalizeShippoAuthToken(rawToken),
		timeoutMs: DEFAULT_TIMEOUT_MS,
	});
}

export function getShippoSdkClient() {
	const rawToken = getRawShippoToken();

	return new Shippo({
		apiKeyHeader: normalizeShippoAuthToken(rawToken),
		timeoutMs: DEFAULT_TIMEOUT_MS,
	});
}
