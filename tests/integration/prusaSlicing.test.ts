import fs from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { quotes, sliceJobs, sliceResults } from "$lib/server/db/schema";
import { parseGcodeFile } from "$lib/server/slicer/parseGcode";
import { runPrusaSlicer } from "$lib/server/slicer/runPrusaSlicer";
import { runSlicerWorkerOnce } from "$lib/server/workers/slicer-worker";
import {
	createIntegrationTestContext,
	listSliceableFixtures,
	seedSliceJob,
	type IntegrationTestContext,
} from "./helpers/testEnvironment";

let ctx: IntegrationTestContext;
let sliceableFixtures: Awaited<ReturnType<typeof listSliceableFixtures>>;

beforeAll(async () => {
	ctx = await createIntegrationTestContext();
	sliceableFixtures = await listSliceableFixtures();
});

afterAll(async () => {
	await ctx.dispose();
});

describe("PrusaSlicer fixture integration", () => {
	for (const fixtureName of [
		"IN 174226 mm3.step",
		"NF-A12x25_Public-CAD.stp",
		"Part113.stp",
		"Stanford_Bunny_sample.stl",
		"m3Sorter_04_mini_gridfinity.3mf",
		"rounded_cube.obj",
		"teddy.obj",
		"wrong.stl",
	]) {
		it(`produces print duration and filament estimates for ${fixtureName}`, async () => {
			const fixture = sliceableFixtures.find((entry) => entry.name === fixtureName);
			expect(fixture).toBeDefined();

			const outputPath = path.join(
				ctx.sliceOutputDir,
				`${fixtureName.replace(/[^a-zA-Z0-9_.-]/g, "_")}.gcode`
			);

			await runPrusaSlicer(fixture!.sourcePath, outputPath, { infill: 15 });

			const parsed = await parseGcodeFile(outputPath);
			const gcodeContents = await fs.readFile(outputPath, "utf8");

			expect(gcodeContents).toContain("; estimated printing time");
			expect(gcodeContents).toContain("; total filament used [g]");
			expect(parsed.estimatedPrintTimeSeconds).not.toBeNull();
			expect(parsed.filamentUsedGrams).not.toBeNull();
			expect(parsed.estimatedPrintTimeSeconds ?? 0).toBeGreaterThan(0);
			expect(parsed.filamentUsedGrams ?? 0).toBeGreaterThan(0);
		});
	}
});

describe("slicer worker integration", () => {
	it("persists slice results and quotes a supported model", async () => {
		const seeded = await seedSliceJob({
			ctx,
			fixtureName: "teddy.obj",
		});

		await runSlicerWorkerOnce({
			db: ctx.db,
			sliceOutputDir: ctx.sliceOutputDir,
		});

		const job = await ctx.db.query.sliceJobs.findFirst({
			where: eq(sliceJobs.id, seeded.jobId),
		});
		const result = await ctx.db.query.sliceResults.findFirst({
			where: eq(sliceResults.jobId, seeded.jobId),
		});
		const quote = await ctx.db.query.quotes.findFirst({
			where: eq(quotes.id, seeded.quoteId),
		});

		expect(job?.status).toBe("completed");
		expect(job?.lastError).toBeNull();
		expect(result).not.toBeNull();
		expect(result?.estimatedPrintTimeSeconds ?? 0).toBeGreaterThan(0);
		expect(result?.filamentUsedGrams ?? 0).toBeGreaterThan(0);
		expect(quote?.status).toBe("quoted");
		expect(quote?.statusMessage).toBeNull();

		const metadata = JSON.parse(result!.metadataJson) as {
			slicer?: { exitCode?: number; durationMs?: number };
		};
		expect(metadata.slicer?.exitCode).toBe(0);
		expect(metadata.slicer?.durationMs ?? 0).toBeGreaterThanOrEqual(0);
	});

	it("routes unsupported sldprt inputs to manual review without persisting slice results", async () => {
		const seeded = await seedSliceJob({
			ctx,
			fixtureName: "stamp.sldprt",
		});

		await runSlicerWorkerOnce({
			db: ctx.db,
			sliceOutputDir: ctx.sliceOutputDir,
		});

		const job = await ctx.db.query.sliceJobs.findFirst({
			where: eq(sliceJobs.id, seeded.jobId),
		});
		const result = await ctx.db.query.sliceResults.findFirst({
			where: eq(sliceResults.jobId, seeded.jobId),
		});
		const quote = await ctx.db.query.quotes.findFirst({
			where: eq(quotes.id, seeded.quoteId),
		});

		expect(job?.status).toBe("failed");
		expect(job?.lastError).toBe("Automatic slicing failed and needs manual review.");
		expect(job?.lastError).not.toContain("Unknown file format");
		expect(result).toBeUndefined();
		expect(quote?.status).toBe("needs_review");
		expect(quote?.statusMessage).toBe("Automatic slicing failed and needs manual review.");
	});
});
