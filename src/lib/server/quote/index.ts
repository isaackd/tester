import type { InferInsertModel } from "drizzle-orm";

type NewQuote = InferInsertModel<typeof quotes>;

import { quotes } from "$lib/server/db/schema";
import { db } from "$lib/server/db";

export async function createQuote(data: NewQuote) {
	return db.insert(quotes).values(data);
}
