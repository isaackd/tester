import { json } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";

export function sanitizeDisplayFilename(value: string) {
	const withoutControls = value.replace(/[\u0000-\u001f\u007f]/g, "");
	const withoutSeparators = withoutControls.replace(/[\\/"']/g, "-");
	const collapsed = withoutSeparators.replace(/\s+/g, " ").trim();
	return (collapsed || "upload").slice(0, 180);
}

export function contentLengthExceeds(request: Request, limitBytes: number) {
	const rawLength = request.headers.get("content-length");
	if (!rawLength) {
		return false;
	}

	const parsed = Number(rawLength);
	if (!Number.isFinite(parsed) || parsed <= 0) {
		return false;
	}

	return parsed > limitBytes;
}

export function isTrustedSameOriginRequest(event: RequestEvent) {
	const origin = event.request.headers.get("origin");
	if (origin) {
		return origin === event.url.origin;
	}

	const secFetchSite = event.request.headers.get("sec-fetch-site");
	if (secFetchSite && !["same-origin", "same-site", "none"].includes(secFetchSite)) {
		return false;
	}

	const referer = event.request.headers.get("referer");
	if (referer) {
		return referer.startsWith(event.url.origin);
	}

	return true;
}

export function sameOriginJsonGuard(
	event: RequestEvent,
	message = "Cross-origin requests are not allowed."
) {
	if (isTrustedSameOriginRequest(event)) {
		return null;
	}

	return json({ success: false, error: message }, { status: 403 });
}
