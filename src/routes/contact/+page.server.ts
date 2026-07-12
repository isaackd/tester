import { db } from "$lib/server/db";
import { contactSubmissions } from "$lib/server/db/schema";
import { sendContactSubmissionNotificationEmail } from "$lib/server/email";
import { runLoggedDbOperation } from "$lib/server/logger";
import { eq } from "drizzle-orm";
import { fail } from "@sveltejs/kit";
import { z } from "zod";
import type { Actions, PageServerLoad } from "./$types";
import { contactLimiter, limitedActionFailure } from "$lib/server/security/rateLimit";
import { isTrustedSameOriginRequest } from "$lib/server/security/request";

const MIN_SUBMIT_DELAY_MS = 3000;

const contactSubmissionSchema = z.object({
	name: z.string().trim().min(2, "Please enter your name.").max(120, "Name is too long."),
	email: z.email("Please enter a valid email address."),
	subject: z
		.string()
		.trim()
		.min(3, "Please choose or enter a subject.")
		.max(160, "Subject is too long."),
	message: z
		.string()
		.trim()
		.min(20, "Please include a little more detail in your message.")
		.max(5000, "Message is too long."),
	formRenderedAt: z.coerce.number().int(),
	hpCompany: z.string().optional().default(""),
});

export const load: PageServerLoad = async () => {
	return {
		formRenderedAt: Date.now(),
	};
};

export const actions: Actions = {
	default: async (event) => {
		const logger = event.locals.logger;
		if (!isTrustedSameOriginRequest(event)) {
			return fail(403, {
				success: false,
				error: "Cross-origin requests are not allowed.",
			});
		}

		const formData = await event.request.formData();
		const rawValues = {
			name: String(formData.get("name") ?? ""),
			email: String(formData.get("email") ?? ""),
			subject: String(formData.get("subject") ?? ""),
			message: String(formData.get("message") ?? ""),
			formRenderedAt: String(formData.get("formRenderedAt") ?? "0"),
			hpCompany: String(formData.get("company") ?? ""),
		};

		const limitedResponse = await limitedActionFailure(
			event,
			contactLimiter,
			{ success: false, values: rawValues },
			"Too many messages sent from this connection. Please try again in a little while.",
			{
				limiterName: "contact",
				action: "contact_form_submit",
			}
		);
		if (limitedResponse) {
			return limitedResponse;
		}

		const parsed = contactSubmissionSchema.safeParse(rawValues);

		if (!parsed.success) {
			const firstIssue = parsed.error.issues[0];
			return fail(400, {
				success: false,
				error: firstIssue?.message ?? "Please check the form and try again.",
				values: rawValues,
			});
		}

		const { name, email, subject, message, formRenderedAt, hpCompany } = parsed.data;
		const now = Date.now();

		if (hpCompany) {
			return fail(400, {
				success: false,
				error: "Unable to send message. Please try again.",
				values: rawValues,
			});
		}

		if (now - formRenderedAt < MIN_SUBMIT_DELAY_MS) {
			return fail(400, {
				success: false,
				error: "Please wait a moment before sending your message.",
				values: rawValues,
			});
		}

		try {
			const [submission] = await runLoggedDbOperation(
				logger,
				{ operation: "insert", table: "contact_submissions" },
				() =>
					db
						.insert(contactSubmissions)
						.values({
							name,
							email,
							subject,
							message,
							status: "new",
							createdAt: new Date(),
						})
						.returning({ id: contactSubmissions.id })
			);

			try {
				await sendContactSubmissionNotificationEmail({
					customerName: name,
					customerEmail: email,
					subject,
					message,
				});

				await runLoggedDbOperation(
					logger,
					{ operation: "update", table: "contact_submissions" },
					() =>
						db
							.update(contactSubmissions)
							.set({ status: "notified" })
							.where(eq(contactSubmissions.id, submission.id))
				);
			} catch (notificationError) {
				logger.error(
					{
						err: notificationError,
						requestId: event.locals.requestId,
						contactSubmissionId: submission.id,
					},
					"contact.notification.failed"
				);

				await runLoggedDbOperation(
					logger,
					{ operation: "update", table: "contact_submissions" },
					() =>
						db
							.update(contactSubmissions)
							.set({ status: "notification_failed" })
							.where(eq(contactSubmissions.id, submission.id))
				);
			}

			return {
				success: true,
				message: "Your message was received. We’ll get back to you shortly.",
			};
		} catch (submissionError) {
			logger.error(
				{
					err: submissionError,
					requestId: event.locals.requestId,
				},
				"email.send.failed"
			);
			return fail(500, {
				success: false,
				error: "We couldn't send your message right now. Please try again shortly.",
				values: rawValues,
			});
		}
	},
};
