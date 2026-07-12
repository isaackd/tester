import type { Logger } from "pino";
import z from "zod";
import { prusaCli } from ".";

const ModelInfoSchema = z.object({
	sizeX: z.number(),
	sizeY: z.number(),
	sizeZ: z.number(),

	minX: z.number(),
	minY: z.number(),
	minZ: z.number(),
	maxX: z.number(),
	maxY: z.number(),
	maxZ: z.number(),

	numberOfFacets: z.number(),
	manifold: z.boolean(),

	volume: z.number(),
	numberOfParts: z.number(),

	openEdges: z.number().optional(),
	facetsRemoved: z.number().optional(),
	facetsReversed: z.number().optional(),
	backwardsEdges: z.number().optional(),
});

export type ModelInfo = z.infer<typeof ModelInfoSchema>;

function camelize<T>(obj: Record<string, T>) {
	const result: Record<string, T> = {};

	for (const key in obj) {
		const camelKey = key
			.split("_")
			.map((s, i) => (i === 0 ? s[0] : s[0].toUpperCase()) + s.slice(1))
			.join("");

		result[camelKey] = obj[key];
	}

	return result;
}

function parseModelInfo(text: string): Record<string, ModelInfo> {
	const sections = text.split("[").slice(1);

	const result: Record<string, ModelInfo> = {};

	for (const section of sections) {
		const [fileName, info] = section.split("]\n");
		const modelInfo = parseModelInfoSection(info);

		result[fileName] = modelInfo;
	}

	return result;
}

function parseModelInfoSection(infoText: string): ModelInfo {
	const lines = infoText.split("\n");

	const result: Record<string, string | boolean | number> = {};

	for (const line of lines) {
		const [key, value] = line.split("=", 2).map((s) => s.trim());

		if (!key || !value) {
			break;
		}

		if (key === "manifold") {
			result[key] = value.toLowerCase() === "yes";
		} else {
			result[key] = Number(value);
		}
	}

	return ModelInfoSchema.parse(camelize(result));
}

export async function getModelInfo(
	modelPath: string,
	options?: { logger?: Logger; modelId?: string; fileHash?: string }
) {
	const results = await getModelsInfo([modelPath], options);
	return Object.values(results)[0];
}

export async function getModelsInfo(
	modelPaths: string[],
	options?: { logger?: Logger; modelId?: string; fileHash?: string }
) {
	const { stdout } = await prusaCli(["--info", ...modelPaths], {
		logger: options?.logger,
		commandName: "info",
		modelId: options?.modelId,
		fileHash: options?.fileHash,
	});
	return parseModelInfo(stdout);
}
