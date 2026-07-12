import { describe, expect, it } from "vitest";

import {
	contentLengthExceeds,
	isTrustedSameOriginRequest,
	sameOriginJsonGuard,
	sanitizeDisplayFilename,
} from "../../src/lib/server/security/request";

function createEvent(headers: Record<string, string> = {}) {
	return {
		request: new Request("https://protomass.test/api/upload", {
			headers,
		}),
		url: new URL("https://protomass.test/api/upload"),
	} as Parameters<typeof isTrustedSameOriginRequest>[0];
}

describe("sanitizeDisplayFilename", () => {
	it("removes control characters, path separators, and collapses whitespace", () => {
		expect(sanitizeDisplayFilename('  my/\u0000test\\ "file".stl  ')).toBe("my-test- -file-.stl");
	});

	it("falls back to upload for empty names and truncates long names", () => {
		expect(sanitizeDisplayFilename(" \n\t ")).toBe("upload");
		expect(sanitizeDisplayFilename("a".repeat(200))).toHaveLength(180);
	});
});

describe("contentLengthExceeds", () => {
	it("returns true only when the numeric content-length exceeds the limit", () => {
		expect(
			contentLengthExceeds(
				new Request("https://protomass.test", {
					headers: { "content-length": "101" },
				}),
				100
			)
		).toBe(true);

		expect(
			contentLengthExceeds(
				new Request("https://protomass.test", {
					headers: { "content-length": "100" },
				}),
				100
			)
		).toBe(false);
	});

	it("returns false for missing or invalid content-length values", () => {
		expect(contentLengthExceeds(new Request("https://protomass.test"), 100)).toBe(false);
		expect(
			contentLengthExceeds(
				new Request("https://protomass.test", {
					headers: { "content-length": "abc" },
				}),
				100
			)
		).toBe(false);
		expect(
			contentLengthExceeds(
				new Request("https://protomass.test", {
					headers: { "content-length": "0" },
				}),
				100
			)
		).toBe(false);
	});
});

describe("isTrustedSameOriginRequest", () => {
	it("accepts matching origins and rejects cross-origin origins", () => {
		expect(isTrustedSameOriginRequest(createEvent({ origin: "https://protomass.test" }))).toBe(
			true
		);
		expect(isTrustedSameOriginRequest(createEvent({ origin: "https://evil.test" }))).toBe(false);
	});

	it("uses sec-fetch-site when origin is absent", () => {
		expect(isTrustedSameOriginRequest(createEvent({ "sec-fetch-site": "same-origin" }))).toBe(true);
		expect(isTrustedSameOriginRequest(createEvent({ "sec-fetch-site": "same-site" }))).toBe(true);
		expect(isTrustedSameOriginRequest(createEvent({ "sec-fetch-site": "cross-site" }))).toBe(false);
	});

	it("falls back to referer and then default allow when browser hints are absent", () => {
		expect(
			isTrustedSameOriginRequest(
				createEvent({ referer: "https://protomass.test/dashboard?tab=uploads" })
			)
		).toBe(true);
		expect(isTrustedSameOriginRequest(createEvent({ referer: "https://evil.test/attack" }))).toBe(
			false
		);
		expect(isTrustedSameOriginRequest(createEvent())).toBe(true);
	});
});

describe("sameOriginJsonGuard", () => {
	it("returns null for trusted same-origin requests", () => {
		expect(sameOriginJsonGuard(createEvent({ origin: "https://protomass.test" }))).toBeNull();
	});

	it("returns a 403 json response for cross-origin requests", async () => {
		const response = sameOriginJsonGuard(createEvent({ origin: "https://evil.test" }), "Blocked.");

		expect(response?.status).toBe(403);
		await expect(response?.json()).resolves.toEqual({
			success: false,
			error: "Blocked.",
		});
	});
});
