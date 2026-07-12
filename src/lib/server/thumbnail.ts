import { execFile } from "child_process";
import type { Logger } from "pino";
import { summarizeText } from "$lib/server/logger";
import { exportModelAsStl } from "./slicer";
import path from "path";
import fs from "fs";

interface CliOutput {
	stdout: string;
	stderr: string;
}

type ThumbnailLogContext = {
	logger?: Logger;
	commandName?: string;
	modelId?: string;
	fileHash?: string;
};

export async function stlThumbCli(
	args: string[],
	context: ThumbnailLogContext = {}
): Promise<CliOutput> {
	const startedAt = Date.now();

	return new Promise((resolve, reject) => {
		execFile("stl-thumb", args, (error, stdout, stderr) => {
			if (error) {
				context.logger?.error(
					{
						err: error,
						toolName: "stl-thumb",
						commandName: context.commandName ?? args[0] ?? "generate",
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
					toolName: "stl-thumb",
					commandName: context.commandName ?? args[0] ?? "generate",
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

export async function stlThumbBinaryAvailable(): Promise<boolean> {
	try {
		const { stdout } = await stlThumbCli(["--help"]);
		return stdout.startsWith("Generate thumbnails");
	} catch {
		return false;
	}
}

export async function generateThumbnail(
	file: string,
	outputFile: string,
	context: ThumbnailLogContext = {}
): Promise<void> {
	const ext = path.extname(file).toLowerCase();
	if (![".stl", ".obj", ".3mf"].includes(ext)) {
		await exportModelAsStl(file);
		const parsedFile = path.parse(file);
		file = path.resolve(parsedFile.dir, parsedFile.name + ".stl");
		await stlThumbCli([file, outputFile, "-s", "256"], context);
		fs.unlinkSync(file);
	} else {
		await stlThumbCli([file, outputFile, "-s", "256"], context);
	}
}

// generateThumbnail("/Users/isaac/Downloads/16707_mm3.stl", "out.png");
