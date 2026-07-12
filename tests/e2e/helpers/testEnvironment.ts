import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const stateDir = path.join(projectRoot, ".playwright");
const stateFilePath = path.join(stateDir, "e2e-test-environment.json");
const e2eBaseUrl = "http://127.0.0.1:4173";
const environmentVersion = 2;
const runIdEnvKey = "PROTOMASS_E2E_RUN_ID";

export type E2ETestEnvironment = {
	version: number;
	runId: string;
	tempRoot: string;
	dbFilePath: string;
	dbUrl: string;
	modelStorageDir: string;
	thumbnailDir: string;
	sliceOutputDir: string;
	env: Record<string, string>;
};

export function provisionE2ETestEnvironment(): E2ETestEnvironment {
	const runId = getOrCreateRunId();
	const existingState = readExistingState();

	if (existingState && isProvisionedStateUsable(existingState) && existingState.runId === runId) {
		applyStateEnv(existingState);
		return existingState;
	}

	if (existingState) {
		cleanupE2ETestEnvironment();
	}

	const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "protomass-e2e-"));
	const dbFilePath = path.join(tempRoot, "e2e.db");
	const dbUrl = `file:${dbFilePath}`;
	const modelStorageDir = path.join(tempRoot, "models");
	const thumbnailDir = path.join(tempRoot, "thumbnails");
	const sliceOutputDir = path.join(tempRoot, "slices");
	const env = {
		DB_FILE_NAME: dbUrl,
		BETTER_AUTH_BASE_URL: e2eBaseUrl,
		BETTER_AUTH_SECRET:
			process.env.BETTER_AUTH_SECRET ??
			createHash("sha256").update("protomass-e2e").digest("base64"),
		PROTOMASS_MODEL_STORAGE_DIR: modelStorageDir,
		PROTOMASS_THUMBNAIL_DIR: thumbnailDir,
		PROTOMASS_SLICE_OUTPUT_DIR: sliceOutputDir,
		SLICER_WORKER_POLL_MS: "250",
	};

	for (const dir of [modelStorageDir, thumbnailDir, sliceOutputDir]) {
		fs.mkdirSync(dir, { recursive: true });
	}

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

	execFileSync("npx", ["tsx", "scripts/seed-config.ts"], {
		cwd: projectRoot,
		stdio: "pipe",
		env: {
			...process.env,
			...env,
		},
	});

	const state: E2ETestEnvironment = {
		version: environmentVersion,
		runId,
		tempRoot,
		dbFilePath,
		dbUrl,
		modelStorageDir,
		thumbnailDir,
		sliceOutputDir,
		env,
	};

	fs.mkdirSync(stateDir, { recursive: true });
	fs.writeFileSync(stateFilePath, JSON.stringify(state, null, 2));

	return state;
}

export function cleanupE2ETestEnvironment() {
	const state = readExistingState();
	if (!state) {
		return;
	}

	fs.rmSync(state.tempRoot, { recursive: true, force: true });
	fs.rmSync(stateFilePath, { force: true });
}

export function getE2ETestEnvironment() {
	const state = readExistingState();
	if (!state) {
		throw new Error("E2E test environment has not been provisioned.");
	}

	applyStateEnv(state);

	return state;
}

function readExistingState(): E2ETestEnvironment | null {
	if (!fs.existsSync(stateFilePath)) {
		return null;
	}

	return JSON.parse(fs.readFileSync(stateFilePath, "utf8")) as E2ETestEnvironment;
}

function getOrCreateRunId() {
	const existingRunId = process.env[runIdEnvKey];
	if (existingRunId) {
		return existingRunId;
	}

	const runId = randomUUID();
	process.env[runIdEnvKey] = runId;
	return runId;
}

function isProvisionedStateUsable(state: E2ETestEnvironment) {
	if (state.version !== environmentVersion) {
		return false;
	}

	return [
		state.tempRoot,
		state.dbFilePath,
		state.modelStorageDir,
		state.thumbnailDir,
		state.sliceOutputDir,
	].every((entry) => fs.existsSync(entry));
}

function applyStateEnv(state: E2ETestEnvironment) {
	for (const [key, value] of Object.entries(state.env)) {
		process.env[key] = value;
	}
}
