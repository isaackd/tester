import type { MaterialId } from "$lib/materials";
import "dotenv/config";
import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Unit = "mm" | "cm" | "in";
export type MaterialKind = MaterialId;
export type Database = LibSQLDatabase<typeof schema>;

export function createDb(databaseUrl: string): Database {
	const client = createClient({ url: databaseUrl });
	configureSqliteClient(client, databaseUrl);
	return drizzle({ client, schema });
}

export const db = createDb(process.env.DB_FILE_NAME!);

function configureSqliteClient(client: ReturnType<typeof createClient>, databaseUrl: string) {
	if (!databaseUrl.startsWith("file:")) {
		return;
	}

	void client.execute("PRAGMA journal_mode=WAL").catch(() => {});
	void client.execute("PRAGMA busy_timeout=5000").catch(() => {});
}
