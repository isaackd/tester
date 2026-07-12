import path from "path";
import { fileTypeFromBuffer } from "file-type";
import { sanitizeDisplayFilename } from "$lib/server/security/request";

const allowedExtensions = new Set([".stl", ".obj", ".step", ".stp", ".3mf"]);
export const maxUploadSizeBytes = 50 * 1024 * 1024;

type UploadValidationResult = {
	buffer: Buffer;
	normalizedFileName: string;
	extension: string;
};

function isBinaryStl(buffer: Buffer) {
	if (buffer.length < 84) return false;
	const triangleCount = buffer.readUInt32LE(80);
	return 84 + triangleCount * 50 === buffer.length;
}

function startsWithAscii(buffer: Buffer, value: string) {
	return buffer
		.subarray(0, Math.min(buffer.length, 256))
		.toString("utf8")
		.trimStart()
		.startsWith(value);
}

function looksLikeObj(buffer: Buffer) {
	const text = buffer.subarray(0, Math.min(buffer.length, 4096)).toString("utf8");
	return /(^|\n)\s*(v|vn|vt|f|o|g|usemtl)\s+/m.test(text);
}

function hasValidSignature(extension: string, buffer: Buffer) {
	switch (extension) {
		case ".3mf":
			return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
		case ".step":
		case ".stp":
			return startsWithAscii(buffer, "ISO-10303-21;");
		case ".obj":
			return looksLikeObj(buffer);
		case ".stl":
			return startsWithAscii(buffer, "solid") || isBinaryStl(buffer);
		default:
			return false;
	}
}

export async function validateUploadedModelFile(file: File): Promise<UploadValidationResult> {
	const normalizedFileName = sanitizeDisplayFilename(file.name);
	const extension = path.extname(normalizedFileName).toLowerCase();

	if (!allowedExtensions.has(extension)) {
		throw new Error("Unsupported file type");
	}

	if (file.size <= 0 || file.size > maxUploadSizeBytes) {
		throw new Error("Invalid file size");
	}

	const buffer = Buffer.from(await file.arrayBuffer());
	const detectedType = await fileTypeFromBuffer(buffer);

	if (!hasValidSignature(extension, buffer)) {
		throw new Error("Invalid file contents");
	}

	return {
		buffer,
		normalizedFileName,
		extension,
	};
}
