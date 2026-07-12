import {
	ShippoAddressValidationError,
	shippoAddressValidationInputSchema,
	validateAddressWithShippo,
} from "$lib/server/shipping/addressValidation";
import { sameOriginJsonGuard } from "$lib/server/security/request";
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async (event) => {
	const blockedResponse = sameOriginJsonGuard(event);
	if (blockedResponse) {
		return blockedResponse;
	}

	const body = await event.request.json().catch(() => null);
	const parsed = shippoAddressValidationInputSchema.safeParse(body);

	if (!parsed.success) {
		const firstIssue = parsed.error.issues[0];

		return json(
			{
				success: false,
				error: firstIssue?.message ?? "Check the address fields and try again.",
			},
			{ status: 400 }
		);
	}

	try {
		const result = await validateAddressWithShippo(parsed.data);

		return json({
			success: true,
			result,
		});
	} catch (error) {
		event.locals.logger.error(
			{
				err: error,
				requestId: event.locals.requestId,
			},
			"shippo.address_validation.failed"
		);

		if (error instanceof ShippoAddressValidationError) {
			return json(
				{
					success: false,
					error: "Shippo could not validate that address.",
					details: error.details,
				},
				{ status: error.status }
			);
		}

		const message = "Address validation is unavailable right now.";

		return json(
			{
				success: false,
				error: message,
			},
			{ status: 500 }
		);
	}
};
