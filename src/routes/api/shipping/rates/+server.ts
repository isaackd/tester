import {
	ShippoRatesError,
	quoteRatesWithShippo,
	shippoRatesInputSchema,
} from "$lib/server/shipping/rates";
import { sameOriginJsonGuard } from "$lib/server/security/request";
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async (event) => {
	const blockedResponse = sameOriginJsonGuard(event);
	if (blockedResponse) {
		return blockedResponse;
	}

	const body = await event.request.json().catch(() => null);
	const parsed = shippoRatesInputSchema.safeParse(body);

	if (!parsed.success) {
		const firstIssue = parsed.error.issues[0];

		return json(
			{
				success: false,
				error: firstIssue?.message ?? "Check the shipping quote fields and try again.",
			},
			{ status: 400 }
		);
	}

	try {
		const result = await quoteRatesWithShippo(parsed.data);
		return json({ success: true, result });
	} catch (error) {
		event.locals.logger.error(
			{
				err: error,
				requestId: event.locals.requestId,
			},
			"shippo.rates.failed"
		);

		if (error instanceof ShippoRatesError) {
			return json(
				{
					success: false,
					error: error.message,
					details: error.details,
				},
				{ status: error.status }
			);
		}

		const message = "Shipping rates are unavailable right now.";

		return json(
			{
				success: false,
				error: message,
			},
			{ status: 500 }
		);
	}
};
