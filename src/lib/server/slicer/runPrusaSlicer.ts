import { spawn } from "node:child_process";
import path from "node:path";

export type RunPrusaSlicerConfig = {
	binaryPath?: string;
	timeoutMs?: number;
	loadConfigPath?: string | null;
	extraArgs?: string[];
	infill?: number | null;
};

export type RunPrusaSlicerResult = {
	command: string;
	args: string[];
	exitCode: number;
	signal: NodeJS.Signals | null;
	stdout: string;
	stderr: string;
	durationMs: number;
};

export class PrusaSlicerError extends Error {
	code: "SPAWN_ERROR" | "EXIT_ERROR" | "TIMEOUT";
	stdout: string;
	stderr: string;
	exitCode: number | null;
	signal: NodeJS.Signals | null;
	durationMs: number;

	constructor(
		message: string,
		options: {
			code: "SPAWN_ERROR" | "EXIT_ERROR" | "TIMEOUT";
			stdout?: string;
			stderr?: string;
			exitCode?: number | null;
			signal?: NodeJS.Signals | null;
			durationMs: number;
			cause?: unknown;
		}
	) {
		super(message, { cause: options.cause });
		this.name = "PrusaSlicerError";
		this.code = options.code;
		this.stdout = options.stdout ?? "";
		this.stderr = options.stderr ?? "";
		this.exitCode = options.exitCode ?? null;
		this.signal = options.signal ?? null;
		this.durationMs = options.durationMs;
	}
}

export async function runPrusaSlicer(
	inputPath: string,
	outputPath: string,
	config: RunPrusaSlicerConfig = {}
): Promise<RunPrusaSlicerResult> {
	const binaryPath = config.binaryPath ?? process.env.PRUSA_SLICER_BIN ?? "PrusaSlicer";
	const timeoutMs = config.timeoutMs ?? Number(process.env.PRUSA_SLICER_TIMEOUT_MS ?? 120_000);
	const normalizedInfill = config.infill != null ? Math.max(0, Math.min(100, config.infill)) : null;
	const defaultConfigPath =
		process.env.PRUSA_SLICER_CONFIG_PATH?.trim() || path.resolve(process.cwd(), "ops/printer.ini");
	const args = [
		"--export-gcode",
		inputPath,
		"--output",
		outputPath,
		"--load",
		defaultConfigPath,
		...(config.loadConfigPath && config.loadConfigPath !== defaultConfigPath
			? ["--load", config.loadConfigPath]
			: []),
		...(normalizedInfill != null ? ["--fill-density", `${normalizedInfill}%`] : []),
		...(normalizedInfill === 100 ? ["--fill-pattern", "rectilinear"] : []),
		...(config.extraArgs ?? []),
	];

	const startedAt = Date.now();

	return new Promise((resolve, reject) => {
		const child = spawn(binaryPath, args, {
			stdio: ["ignore", "pipe", "pipe"],
		});

		let stdout = "";
		let stderr = "";
		let timeoutTriggered = false;

		const timeout = setTimeout(() => {
			timeoutTriggered = true;
			child.kill("SIGTERM");
			setTimeout(() => {
				if (!child.killed) {
					child.kill("SIGKILL");
				}
			}, 5_000).unref();
		}, timeoutMs);

		child.stdout.on("data", (chunk: Buffer | string) => {
			stdout += chunk.toString();
		});

		child.stderr.on("data", (chunk: Buffer | string) => {
			stderr += chunk.toString();
		});

		child.on("error", (cause) => {
			clearTimeout(timeout);
			reject(
				new PrusaSlicerError(`Unable to start PrusaSlicer with binary "${binaryPath}".`, {
					code: "SPAWN_ERROR",
					stdout,
					stderr,
					durationMs: Date.now() - startedAt,
					cause,
				})
			);
		});

		child.on("close", (exitCode, signal) => {
			clearTimeout(timeout);
			const durationMs = Date.now() - startedAt;

			if (timeoutTriggered) {
				reject(
					new PrusaSlicerError(`PrusaSlicer timed out after ${timeoutMs}ms.`, {
						code: "TIMEOUT",
						stdout,
						stderr,
						exitCode,
						signal,
						durationMs,
					})
				);
				return;
			}

			if (exitCode !== 0) {
				reject(
					new PrusaSlicerError(`PrusaSlicer exited with code ${exitCode ?? "unknown"}.`, {
						code: "EXIT_ERROR",
						stdout,
						stderr,
						exitCode,
						signal,
						durationMs,
					})
				);
				return;
			}

			resolve({
				command: binaryPath,
				args,
				exitCode: exitCode ?? 0,
				signal,
				stdout,
				stderr,
				durationMs,
			});
		});
	});
}
