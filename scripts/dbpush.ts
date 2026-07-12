import "dotenv/config";
import { createClient } from "@libsql/client";
import { execFileSync } from "node:child_process";

async function enableWal(databaseUrl: string) {
	if (!databaseUrl.startsWith("file:")) {
		console.log(`Skipping WAL setup for non-file database: ${databaseUrl}`);
		return;
	}

	const client = createClient({ url: databaseUrl });

	try {
		await client.execute("PRAGMA journal_mode=WAL");
		await client.execute("PRAGMA busy_timeout=5000");

		const result = await client.execute("PRAGMA journal_mode");
		const mode = String(result.rows[0]?.journal_mode ?? "").toLowerCase();

		if (mode !== "wal") {
			throw new Error(`Expected journal_mode=wal, received ${mode || "unknown"}.`);
		}

		console.log(`SQLite WAL mode confirmed for ${databaseUrl}`);
	} finally {
		client.close();
	}
}

async function main() {
	const databaseUrl = process.env.DB_FILE_NAME;
	if (!databaseUrl) {
		throw new Error("DB_FILE_NAME is required.");
	}

	execFileSync("npx", ["drizzle-kit", "push"], { stdio: "inherit" });
	await enableWal(databaseUrl);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
