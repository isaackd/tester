import { beforeEach, describe, expect, it, vi } from "vitest";

const { fileTypeFromBuffer } = vi.hoisted(() => ({
	fileTypeFromBuffer: vi.fn(),
}));

vi.mock("file-type", () => ({
	fileTypeFromBuffer,
}));

import {
	maxUploadSizeBytes,
	validateUploadedModelFile,
} from "../../src/lib/server/models/uploadValidation";

function createFile(name: string, contents: string | Uint8Array) {
	return new File([contents as unknown as BlobPart], name);
}

function createBinaryStlBuffer() {
	const buffer = Buffer.alloc(84);
	buffer.writeUInt32LE(0, 80);
	return buffer;
}

describe("validateUploadedModelFile", () => {
	beforeEach(() => {
		fileTypeFromBuffer.mockReset();
		fileTypeFromBuffer.mockResolvedValue(undefined);
	});

	it("accepts valid OBJ uploads and returns a sanitized filename", async () => {
		const file = createFile(' part "name".obj ', "v 0 0 0\nf 1 1 1\n");

		await expect(validateUploadedModelFile(file)).resolves.toMatchObject({
			normalizedFileName: "part -name-.obj",
			extension: ".obj",
		});
		expect(fileTypeFromBuffer).toHaveBeenCalledTimes(1);
	});

	it("accepts valid STEP, STP, 3MF, and STL signatures", async () => {
		await expect(
			validateUploadedModelFile(createFile("model.step", "ISO-10303-21;\nHEADER;\n"))
		).resolves.toMatchObject({ extension: ".step" });

		await expect(
			validateUploadedModelFile(createFile("model.stp", "ISO-10303-21;\nDATA;\n"))
		).resolves.toMatchObject({ extension: ".stp" });

		await expect(
			validateUploadedModelFile(createFile("model.3mf", new Uint8Array([0x50, 0x4b, 0x03, 0x04])))
		).resolves.toMatchObject({ extension: ".3mf" });

		await expect(
			validateUploadedModelFile(createFile("model.stl", createBinaryStlBuffer()))
		).resolves.toMatchObject({ extension: ".stl" });
	});

	it("rejects unsupported file extensions", async () => {
		await expect(validateUploadedModelFile(createFile("model.txt", "hello"))).rejects.toThrow(
			"Unsupported file type"
		);
	});

	it("rejects zero-byte and oversized uploads", async () => {
		await expect(validateUploadedModelFile(createFile("empty.obj", ""))).rejects.toThrow(
			"Invalid file size"
		);

		const oversizedFile = {
			name: "large.obj",
			size: maxUploadSizeBytes + 1,
			arrayBuffer: vi.fn(),
		} as unknown as File;

		await expect(validateUploadedModelFile(oversizedFile)).rejects.toThrow("Invalid file size");
	});

	it("rejects files whose contents do not match the allowed signature", async () => {
		await expect(
			validateUploadedModelFile(createFile("model.obj", "this is not an obj"))
		).rejects.toThrow("Invalid file contents");

		await expect(
			validateUploadedModelFile(createFile("model.3mf", new Uint8Array([0x00, 0x01, 0x02, 0x03])))
		).rejects.toThrow("Invalid file contents");
	});
});
