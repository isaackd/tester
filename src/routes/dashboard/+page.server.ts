import { db } from "$lib/server/db";
import { fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { and, desc, eq } from "drizzle-orm";
import { orders, quotes } from "$lib/server/db/schema";
import { auth } from "$lib/server/auth";
import { getOrderForDisplayWithFreshInvoiceStatus } from "$lib/server/orders/revisions";

export const load: PageServerLoad = async (event) => {
	const session = await auth.api.getSession({
		headers: event.request.headers,
	});

	if (!session?.user?.id) {
		throw redirect(303, "/login");
	}

	const userOrders = await db.query.orders.findMany({
		where: eq(orders.userId, session.user.id),
		columns: { id: true, quoteId: true },
		orderBy: [desc(orders.createdAt), desc(orders.id)],
	});

	const detailedOrders = (
		await Promise.all(
			userOrders.map((order) =>
				getOrderForDisplayWithFreshInvoiceStatus(order.id, {
					requestId: event.locals.requestId,
				})
			)
		)
	).filter(
		(
			order
		): order is NonNullable<Awaited<ReturnType<typeof getOrderForDisplayWithFreshInvoiceStatus>>> =>
			order !== null
	);

	const orderedQuoteIds = new Set(userOrders.map((order) => order.quoteId));

	const userQuotes = await db.query.quotes.findMany({
		where: and(eq(quotes.userId, session.user.id), eq(quotes.hiddenFromDashboard, false)),
		orderBy: [desc(quotes.createdAt), desc(quotes.id)],
		with: {
			model: {
				with: {
					blob: true,
				},
			},
		},
	});

	const activeQuotes = await Promise.all(
		userQuotes
			.filter((quote) => !orderedQuoteIds.has(quote.id))
			.map(async (quote) => ({
				publicId: quote.publicId,
				createdAt: quote.createdAt,
				unit: quote.unit,
				material: quote.material,
				quantity: quote.quantity,
				model: {
					id: quote.model.id,
					originalFileName: quote.model.originalFileName,
					volumeMm3: quote.model.blob.volumeMm3,
				},
			}))
	);

	return {
		session,
		quotes: activeQuotes,
		orders: detailedOrders,
	};
};

export const actions: Actions = {
	hideQuote: async ({ request }) => {
		const session = await auth.api.getSession({
			headers: request.headers,
		});

		if (!session?.user?.id) {
			throw redirect(303, "/login");
		}

		const formData = await request.formData();
		const quotePublicId = String(formData.get("quotePublicId") ?? "").trim();

		if (!quotePublicId) {
			return fail(400, { error: "Missing quote id." });
		}

		const [updatedQuote] = await db
			.update(quotes)
			.set({ hiddenFromDashboard: true })
			.where(and(eq(quotes.publicId, quotePublicId), eq(quotes.userId, session.user.id)))
			.returning({ id: quotes.id });

		if (!updatedQuote) {
			return fail(404, { error: "Quote not found." });
		}

		return { success: true };
	},
};
