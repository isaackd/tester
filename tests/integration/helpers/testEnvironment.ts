import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDb, type Database } from "../../../src/lib/server/db";
import { modelBlobs, models, quotes, sliceJobs } from "../../../src/lib/server/db/schema";
import { getStoredModelFilePath } from "../../../src/lib/server/models/storage";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const fixturesDir = path.resolve(projectRoot, "tests/assets/models");

export type IntegrationTestContext = {
	tempRoot: string;
	dbFilePath: string;
	dbUrl: string;
	modelStorageDir: string;
	thumbnailDir: string;
	sliceOutputDir: string;
	db: Database;
	dispose: () => Promise<void>;
};

export async function createIntegrationTestContext(): Promise<IntegrationTestContext> {
	const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "protomass-integration-"));
	const dbFilePath = path.join(tempRoot, "integration.db");
	const dbUrl = `file:${dbFilePath}`;
	const modelStorageDir = path.join(tempRoot, "models");
	const thumbnailDir = path.join(tempRoot, "thumbnails");
	const sliceOutputDir = path.join(tempRoot, "slices");

	await Promise.all([
		fs.mkdir(modelStorageDir, { recursive: true }),
		fs.mkdir(thumbnailDir, { recursive: true }),
		fs.mkdir(sliceOutputDir, { recursive: true }),
	]);

	const previousEnv = {
		PROTOMASS_MODEL_STORAGE_DIR: process.env.PROTOMASS_MODEL_STORAGE_DIR,
		PROTOMASS_THUMBNAIL_DIR: process.env.PROTOMASS_THUMBNAIL_DIR,
		PROTOMASS_SLICE_OUTPUT_DIR: process.env.PROTOMASS_SLICE_OUTPUT_DIR,
	};

	process.env.PROTOMASS_MODEL_STORAGE_DIR = modelStorageDir;
	process.env.PROTOMASS_THUMBNAIL_DIR = thumbnailDir;
	process.env.PROTOMASS_SLICE_OUTPUT_DIR = sliceOutputDir;

	execFileSync(
		"npx",
		[
			"drizzle-kit",
			"push",
			"--force",
			"--url",
			dbUrl,
			"--schema",
			"./src/lib/server/db/schema.ts",
			"--dialect",
			"sqlite",
		],
		{
			cwd: projectRoot,
			stdio: "pipe",
		}
	);

	const db = createDb(dbUrl);

	return {
		tempRoot,
		dbFilePath,
		dbUrl,
		modelStorageDir,
		thumbnailDir,
		sliceOutputDir,
		db,
		dispose: async () => {
			if (previousEnv.PROTOMASS_MODEL_STORAGE_DIR == null) {
				delete process.env.PROTOMASS_MODEL_STORAGE_DIR;
			} else {
				process.env.PROTOMASS_MODEL_STORAGE_DIR = previousEnv.PROTOMASS_MODEL_STORAGE_DIR;
			}

			if (previousEnv.PROTOMASS_THUMBNAIL_DIR == null) {
				delete process.env.PROTOMASS_THUMBNAIL_DIR;
			} else {
				process.env.PROTOMASS_THUMBNAIL_DIR = previousEnv.PROTOMASS_THUMBNAIL_DIR;
			}

			if (previousEnv.PROTOMASS_SLICE_OUTPUT_DIR == null) {
				delete process.env.PROTOMASS_SLICE_OUTPUT_DIR;
			} else {
				process.env.PROTOMASS_SLICE_OUTPUT_DIR = previousEnv.PROTOMASS_SLICE_OUTPUT_DIR;
			}

			await fs.rm(tempRoot, { recursive: true, force: true });
		},
	};
}

export function listSliceableFixtures() {
	return fs.readdir(fixturesDir).then((entries) =>
		entries
			.filter((entry) => /\.(stl|obj|3mf|stp|step)$/i.test(entry))
			.sort((a, b) => a.localeCompare(b))
			.map((entry) => ({
				name: entry,
				sourcePath: path.join(fixturesDir, entry),
			}))
	);
}

export function getFixturePath(name: string) {
	return path.join(fixturesDir, name);
}

export async function stageFixtureAsStoredModel(ctx: IntegrationTestContext, fixtureName: string) {
	const sourcePath = getFixturePath(fixtureName);
	const buffer = await fs.readFile(sourcePath);
	const extension = path.extname(fixtureName);
	const hash = createHash("sha256").update(buffer).digest("hex");
	const storedPath = getStoredModelFilePath(hash, extension);

	await fs.copyFile(sourcePath, storedPath);

	return {
		sourcePath,
		buffer,
		hash,
		extension,
		storedPath,
	};
}

export async function seedSliceJob(args: {
	ctx: IntegrationTestContext;
	fixtureName: string;
	quoteStatus?: "uploaded" | "slicing" | "quoted" | "needs_review" | "failed";
	jobStatus?: "pending" | "slicing" | "completed" | "failed";
	manualReviewRequested?: boolean;
}) {
	const staged = await stageFixtureAsStoredModel(args.ctx, args.fixtureName);
	const modelId = randomUUID();
	const publicId = `Q-${randomUUID().slice(0, 8).toUpperCase()}`;

	await args.ctx.db.insert(modelBlobs).values({
		hash: staged.hash,
		extension: staged.extension,
		sizeBytes: staged.buffer.byteLength,
		volumeMm3: 1_000,
		analysisJson: JSON.stringify({ volume: 1_000 }),
		createdAt: new Date(),
	});

	await args.ctx.db.insert(models).values({
		id: modelId,
		originalFileName: args.fixtureName,
		blobHash: staged.hash,
		uploadedByGuestId: null,
		uploadedByUserId: null,
		createdAt: new Date(),
	});

	const [quote] = await args.ctx.db
		.insert(quotes)
		.values({
			publicId,
			modelId,
			status: args.quoteStatus ?? "uploaded",
			statusMessage: null,
			unit: "mm",
			material: "pla",
			finish: null,
			notes: null,
			infill: 15,
			quantity: 1,
			sessionTokenHash: null,
			userId: null,
			createdAt: new Date(),
		})
		.returning();

	const [job] = await args.ctx.db
		.insert(sliceJobs)
		.values({
			quoteId: quote.id,
			modelId,
			unit: "mm",
			material: "pla",
			infill: 15,
			status: args.jobStatus ?? "pending",
			manualReviewRequested: args.manualReviewRequested ?? false,
			attempts: 0,
			lastError: null,
			claimedAt: null,
			completedAt: null,
			createdAt: new Date(),
			updatedAt: new Date(),
		})
		.returning();

	return {
		staged,
		modelId,
		quoteId: quote.id,
		jobId: job.id,
	};
}
