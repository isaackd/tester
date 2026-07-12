import { execFile } from "child_process";
import type { Logger } from "pino";
import { summarizeText } from "$lib/server/logger";
import { getModelInfo, getModelsInfo } from "./modelInfo";

interface CliOutput {
	stdout: string;
	stderr: string;
}

type CliLogContext = {
	logger?: Logger;
	commandName?: string;
	modelId?: string;
	fileHash?: string;
};

export async function prusaCli(args: string[], context: CliLogContext = {}): Promise<CliOutput> {
	const startedAt = Date.now();

	return new Promise((resolve, reject) => {
		execFile("PrusaSlicer", args, (error, stdout, stderr) => {
			if (error) {
				context.logger?.error(
					{
						err: error,
						toolName: "PrusaSlicer",
						commandName: context.commandName ?? args[0] ?? "unknown",
						modelId: context.modelId,
						fileHash: context.fileHash,
						durationMs: Date.now() - startedAt,
						exitCode: error.code ?? undefined,
						success: false,
						stderrSummary: summarizeText(stderr, 400),
					},
					"external.request.failed"
				);
				reject(error);
				return;
			}

			context.logger?.info(
				{
					toolName: "PrusaSlicer",
					commandName: context.commandName ?? args[0] ?? "unknown",
					modelId: context.modelId,
					fileHash: context.fileHash,
					durationMs: Date.now() - startedAt,
					exitCode: 0,
					success: true,
				},
				"external.request.completed"
			);

			resolve({ stdout, stderr });
		});
	});
}

export async function prusaBinaryAvailable(): Promise<boolean> {
	try {
		const { stdout } = await prusaCli(["--help"]);
		return stdout.startsWith("PrusaSlicer-");
	} catch {
		return false;
	}
}

export async function exportModelAsStl(file: string) {
	return prusaCli(["--export-stl", file], { commandName: "export-stl" });
}

export { getModelInfo, getModelsInfo };
