import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";

type EnvDirSpec = {
	envName: string;
	description: string;
	resolvePath: (value: string) => string;
};

const storageOwner = process.env.STORAGE_OWNER;
const storageGroup = process.env.STORAGE_GROUP;
const storageMode = process.env.STORAGE_MODE;
const defaultStorageOwner = process.env.SUDO_USER;
const defaultStorageUid = storageOwner
	? undefined
	: defaultStorageOwner
		? Number.parseInt(process.env.SUDO_UID ?? "", 10)
		: typeof process.getuid === "function"
			? process.getuid()
			: undefined;
const defaultStorageGid = storageGroup
	? undefined
	: process.env.SUDO_GID
		? Number.parseInt(process.env.SUDO_GID, 10)
		: typeof process.getgid === "function"
			? process.getgid()
			: undefined;

const dirSpecs: EnvDirSpec[] = [
	{
		envName: "DB_FILE_NAME",
		description: "SQLite database parent directory",
		resolvePath: (value) => {
			if (!value.startsWith("file:")) {
				throw new Error(`DB_FILE_NAME must use a file: URL. Received: ${value}`);
			}

			const databaseFilePath = new URL(value).pathname;
			const lastSlashIndex = databaseFilePath.lastIndexOf("/");
			return lastSlashIndex >= 0 ? databaseFilePath.slice(0, lastSlashIndex) : ".";
		},
	},
	{
		envName: "PROTOMASS_MODEL_STORAGE_DIR",
		description: "model storage directory",
		resolvePath: (value) => value,
	},
	{
		envName: "PROTOMASS_THUMBNAIL_DIR",
		description: "thumbnail storage directory",
		resolvePath: (value) => value,
	},
	{
		envName: "PROTOMASS_ORDER_PHOTO_DIR",
		description: "order photo storage directory",
		resolvePath: (value) => value,
	},
	{
		envName: "PROTOMASS_SLICE_OUTPUT_DIR",
		description: "slice output directory",
		resolvePath: (value) => value,
	},
];

async function ensureDirectory(pathToCreate: string, description: string) {
	await fs.mkdir(pathToCreate, { recursive: true });

	if (storageMode) {
		await fs.chmod(pathToCreate, Number.parseInt(storageMode, 8));
	}

	const ownerUid = storageOwner ? await resolveUserId(storageOwner) : defaultStorageUid;
	const groupGid = storageGroup ? await resolveGroupId(storageGroup) : defaultStorageGid;

	if (ownerUid !== undefined || groupGid !== undefined) {
		await fs.chown(pathToCreate, ownerUid ?? -1, groupGid ?? -1);
	}

	console.log(`Ensured ${description}: ${pathToCreate}${formatAppliedPermissions()}`);
}

async function resolveUserId(userName: string) {
	const passwdFile = await fs.readFile("/etc/passwd", "utf8");
	const matchingLine = passwdFile
		.split("\n")
		.find((line) => line && !line.startsWith("#") && line.split(":")[0] === userName);

	if (!matchingLine) {
		throw new Error(`Unable to resolve STORAGE_OWNER user: ${userName}`);
	}

	const parts = matchingLine.split(":");
	const uid = Number(parts[2]);

	if (!Number.isInteger(uid)) {
		throw new Error(`Invalid uid for STORAGE_OWNER ${userName}`);
	}

	return uid;
}

async function resolveGroupId(groupName: string) {
	const groupFile = await fs.readFile("/etc/group", "utf8");
	const matchingLine = groupFile
		.split("\n")
		.find((line) => line && !line.startsWith("#") && line.split(":")[0] === groupName);

	if (!matchingLine) {
		throw new Error(`Unable to resolve STORAGE_GROUP group: ${groupName}`);
	}

	const parts = matchingLine.split(":");
	const gid = Number(parts[2]);

	if (!Number.isInteger(gid)) {
		throw new Error(`Invalid gid for STORAGE_GROUP ${groupName}`);
	}

	return gid;
}

function formatAppliedPermissions() {
	const applied: string[] = [];

	if (storageOwner) {
		applied.push(`owner=${storageOwner}`);
	} else if (defaultStorageOwner) {
		applied.push(`owner=${defaultStorageOwner}`);
	} else if (defaultStorageUid !== undefined) {
		applied.push(`owner_uid=${defaultStorageUid}`);
	}

	if (storageGroup) {
		applied.push(`group=${storageGroup}`);
	} else if (defaultStorageGid !== undefined) {
		applied.push(`group_gid=${defaultStorageGid}`);
	}

	if (storageMode) {
		applied.push(`mode=${storageMode}`);
	}

	return applied.length > 0 ? ` (${applied.join(", ")})` : "";
}

async function main() {
	for (const spec of dirSpecs) {
		const rawValue = process.env[spec.envName];

		if (!rawValue) {
			console.log(`Skipping ${spec.envName}: not set`);
			continue;
		}

		const resolvedPath = spec.resolvePath(rawValue);
		await ensureDirectory(path.resolve(resolvedPath), spec.description);
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
