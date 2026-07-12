import nodemailer from "nodemailer";
import { env } from "$lib/server/env";
import { hashValue, logger, summarizeText } from "$lib/server/logger";

const smtpHost = env.SMTP_HOST;
const smtpPort = env.SMTP_PORT;
const smtpSecure = true;
const smtpUser = env.SMTP_USER;
const smtpPassword = env.SMTP_PASSWORD;
const smtpFrom = env.SMTP_FROM;
const betterAuthBaseUrl = env.BETTER_AUTH_BASE_URL;

const transporter = nodemailer.createTransport({
	host: smtpHost,
	port: smtpPort,
	secure: smtpSecure,
	auth: {
		user: smtpUser,
		pass: smtpPassword,
	},
});

void verifyTransporterOnStartup();

async function verifyTransporterOnStartup() {
	const startedAt = Date.now();

	try {
		await transporter.verify();
		logger.info(
			{
				provider: "smtp",
				host: smtpHost,
				port: smtpPort,
				secure: smtpSecure,
				authUserHash: hashValue(smtpUser),
				from: smtpFrom,
				durationMs: Date.now() - startedAt,
			},
			"email.transport.ready"
		);
	} catch (err) {
		logger.error(
			{
				err,
				provider: "smtp",
				host: smtpHost,
				port: smtpPort,
				secure: smtpSecure,
				authUserHash: hashValue(smtpUser),
				from: smtpFrom,
				durationMs: Date.now() - startedAt,
				errorCode: err instanceof Error ? summarizeText(err.message, 240) : undefined,
				hint:
					err instanceof Error && "code" in err && err.code === "EAUTH"
						? "SMTP authentication failed during startup verify. Check SMTP_USER, SMTP_PASSWORD, and whether your provider requires an app password or SMTP access to be enabled."
						: "SMTP transport verification failed during startup. Check the SMTP host, port, TLS mode, and provider account settings.",
			},
			"email.transport.unavailable"
		);
	}
}

export async function sendEmail({
	to,
	subject,
	html,
	text,
	from,
	replyTo,
	templateName,
	recipientUserId,
	quoteId,
	orderId,
}: {
	to: string;
	subject: string;
	html: string;
	text?: string;
	from?: string;
	replyTo?: string;
	templateName: string;
	recipientUserId?: string;
	quoteId?: number | string;
	orderId?: number | string;
}) {
	const startedAt = Date.now();
	logger.info(
		{
			toHash: hashValue(to),
			recipientUserId,
			templateName,
			provider: "smtp",
			quoteId,
			orderId,
		},
		"email.send.started"
	);

	try {
		const result = await transporter.sendMail({
			from: from ?? smtpFrom,
			to,
			subject,
			html,
			text,
			replyTo,
		});
		logger.info(
			{
				toHash: hashValue(to),
				recipientUserId,
				templateName,
				provider: "smtp",
				messageId: result.messageId,
				quoteId,
				orderId,
				durationMs: Date.now() - startedAt,
			},
			"email.send.completed"
		);
		return result;
	} catch (err) {
		logger.error(
			{
				err,
				toHash: hashValue(to),
				recipientUserId,
				templateName,
				provider: "smtp",
				quoteId,
				orderId,
				durationMs: Date.now() - startedAt,
				errorCode: err instanceof Error ? summarizeText(err.message, 240) : undefined,
			},
			"email.send.failed"
		);
		throw err;
	}
}

function escapeHtml(value: string) {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

function formatParagraphs(value: string) {
	return escapeHtml(value).replaceAll("\n", "<br />");
}

type ManualReviewEmailInput = {
	orderId: string;
	customerEmail: string;
	customerName?: string | null;
	status: "pending" | "changes_requested" | "cancelled";
	adminStatusMessage?: string | null;
	manualTotal?: number | null;
	invoiceUrl?: string | null;
	orderUrl?: string | null;
};

type RevisionReceivedEmailInput = {
	orderId: string;
	customerEmail: string;
	customerName?: string | null;
	fileName?: string | null;
};

type PaymentReceivedEmailInput = {
	orderId: string;
	customerEmail: string;
	customerName?: string | null;
	invoiceUrl?: string | null;
	orderUrl?: string | null;
};

type OrderStatusUpdateEmailInput = {
	orderId: string;
	customerEmail: string;
	customerName?: string | null;
	status: "printed" | "pickup" | "complete";
	fulfillmentMethod?: "delivery" | "pickup" | null;
	adminStatusMessage?: string | null;
	orderUrl?: string | null;
};

type ContactNotificationEmailInput = {
	customerName: string;
	customerEmail: string;
	subject: string;
	message: string;
};

type VerificationEmailInput = {
	user: {
		name: string;
		email: string;
	};
	url: string;
};

export async function sendManualReviewStatusEmail({
	orderId,
	customerEmail,
	customerName,
	status,
	adminStatusMessage,
	manualTotal,
	invoiceUrl,
	orderUrl,
}: ManualReviewEmailInput) {
	const greetingName = customerName?.trim() || "there";
	const dashboardUrl = `${betterAuthBaseUrl}/dashboard`;
	const trimmedMessage = adminStatusMessage?.trim();

	let subject = `Update on Protomass order ${orderId}`;
	let intro = "";
	const detailLines: string[] = [`Order ${orderId}`];

	if (status === "pending") {
		subject = `Your Protomass order ${orderId} has been approved`;
		intro = "Your order has been approved and moved forward in our production workflow.";

		if (typeof manualTotal === "number" && Number.isFinite(manualTotal) && manualTotal > 0) {
			detailLines.push(`Approved total: $${manualTotal.toFixed(2)}`);
		}

		if (invoiceUrl) {
			detailLines.push(`Payment link: ${invoiceUrl}`);
		}

		if (orderUrl) {
			detailLines.push(`Order details: ${orderUrl}`);
		}
	} else if (status === "changes_requested") {
		subject = `Changes requested for Protomass order ${orderId}`;
		intro = "We need a few updates before we can continue with your order.";
	} else {
		subject = `Protomass order ${orderId} has been cancelled`;
		intro = "Your order has been cancelled.";
	}

	detailLines.push(`Dashboard: ${dashboardUrl}`);

	const textSections = [`Hi ${greetingName},`, "", intro, "", ...detailLines];

	if (trimmedMessage) {
		textSections.push("", "Message from Protomass:", trimmedMessage);
	}

	textSections.push("", "Thanks,", "Protomass");

	const htmlSections = [
		`<p>Hi ${escapeHtml(greetingName)},</p>`,
		`<p>${escapeHtml(intro)}</p>`,
		`<ul>${detailLines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
	];

	if (trimmedMessage) {
		htmlSections.push(
			`<p><strong>Message from Protomass 3D:</strong></p>`,
			`<p>${formatParagraphs(trimmedMessage)}</p>`
		);
	}

	return sendEmail({
		to: customerEmail,
		subject,
		text: textSections.join("\n"),
		html: htmlSections.join(""),
		templateName:
			status === "pending"
				? "quote_ready"
				: status === "changes_requested"
					? "admin_changes_requested"
					: "order_status_update",
		orderId,
	});
}

export async function sendRevisionReceivedEmail({
	orderId,
	customerEmail,
	customerName,
	fileName,
}: RevisionReceivedEmailInput) {
	const greetingName = customerName?.trim() || "there";
	const dashboardUrl = `${betterAuthBaseUrl}/dashboard`;
	const trimmedFileName = fileName?.trim();
	const subject = `We received your revised model for Protomass order ${orderId}`;
	const intro =
		"We received your revised model upload and our team will review it shortly before moving your order forward.";
	const detailLines = [`Order ${orderId}`, `Dashboard: ${dashboardUrl}`];

	if (trimmedFileName) {
		detailLines.splice(1, 0, `Uploaded file: ${trimmedFileName}`);
	}

	const textSections = [
		`Hi ${greetingName},`,
		"",
		intro,
		"",
		...detailLines,
		"",
		"Thanks,",
		"Protomass",
	];

	const htmlSections = [
		`<p>Hi ${escapeHtml(greetingName)},</p>`,
		`<p>${escapeHtml(intro)}</p>`,
		`<ul>${detailLines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
	];

	return sendEmail({
		to: customerEmail,
		subject,
		text: textSections.join("\n"),
		html: htmlSections.join(""),
		templateName: "order_status_update",
		orderId,
	});
}

export async function sendPaymentReceivedEmail({
	orderId,
	customerEmail,
	customerName,
	invoiceUrl,
	orderUrl,
}: PaymentReceivedEmailInput) {
	const greetingName = customerName?.trim() || "there";
	const dashboardUrl = `${betterAuthBaseUrl}/dashboard`;
	const detailLines = [`Order ${orderId}`, `Dashboard: ${dashboardUrl}`];

	if (invoiceUrl) {
		detailLines.splice(1, 0, `Invoice: ${invoiceUrl}`);
	}

	if (orderUrl) {
		detailLines.splice(invoiceUrl ? 2 : 1, 0, `Order details: ${orderUrl}`);
	}

	const textSections = [
		`Hi ${greetingName},`,
		"",
		"We received your payment and your Protomass order is now confirmed.",
		"We'll continue moving it through production and email you again if we need anything else or when the order status changes.",
		"",
		...detailLines,
		"",
		"Thanks,",
		"Protomass",
	];

	const htmlSections = [
		`<p>Hi ${escapeHtml(greetingName)},</p>`,
		"<p>We received your payment and your Protomass order is now confirmed.</p>",
		"<p>We'll continue moving it through production and email you again if we need anything else or when the order status changes.</p>",
		`<ul>${detailLines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
	];

	return sendEmail({
		to: customerEmail,
		subject: `Payment received for Protomass order ${orderId}`,
		text: textSections.join("\n"),
		html: htmlSections.join(""),
		templateName: "payment_received",
		orderId,
	});
}

export async function sendOrderStatusUpdateEmail({
	orderId,
	customerEmail,
	customerName,
	status,
	fulfillmentMethod,
	adminStatusMessage,
	orderUrl,
}: OrderStatusUpdateEmailInput) {
	const greetingName = customerName?.trim() || "there";
	const dashboardUrl = `${betterAuthBaseUrl}/dashboard`;
	const trimmedMessage = adminStatusMessage?.trim();
	const isDeliveryOrder = fulfillmentMethod === "delivery";
	const detailLines = [`Order ${orderId}`];

	let subject = `Update on Protomass order ${orderId}`;
	let intro = "There is an update on your Protomass order.";

	if (status === "printed") {
		subject = `Your Protomass order ${orderId} has been printed`;
		intro = isDeliveryOrder
			? "Your order has been printed and is being packed for shipment."
			: "Your order has been printed and is being prepared for pickup.";
	} else if (status === "pickup") {
		subject = isDeliveryOrder
			? `Your Protomass order ${orderId} has shipped`
			: `Your Protomass order ${orderId} is ready for pickup`;
		intro = isDeliveryOrder ? "Your order has shipped." : "Your order is ready for pickup.";
	} else if (status === "complete") {
		subject = isDeliveryOrder
			? `Your Protomass order ${orderId} has been delivered`
			: `Your Protomass order ${orderId} is complete`;
		intro = isDeliveryOrder
			? "Your order has been marked as delivered."
			: "Your order has been marked as complete.";
	}

	if (orderUrl) {
		detailLines.push(`Order details: ${orderUrl}`);
	}

	detailLines.push(`Dashboard: ${dashboardUrl}`);

	const textSections = [`Hi ${greetingName},`, "", intro, "", ...detailLines];

	if (trimmedMessage) {
		textSections.push("", "Message from Protomass:", trimmedMessage);
	}

	textSections.push("", "Thanks,", "Protomass");

	const htmlSections = [
		`<p>Hi ${escapeHtml(greetingName)},</p>`,
		`<p>${escapeHtml(intro)}</p>`,
		`<ul>${detailLines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
	];

	if (trimmedMessage) {
		htmlSections.push(
			"<p><strong>Message from Protomass 3D:</strong></p>",
			`<p>${formatParagraphs(trimmedMessage)}</p>`
		);
	}

	return sendEmail({
		to: customerEmail,
		subject,
		text: textSections.join("\n"),
		html: htmlSections.join(""),
		templateName: "order_status_update",
		orderId,
	});
}

export async function sendContactSubmissionNotificationEmail({
	customerName,
	customerEmail,
	subject,
	message,
}: ContactNotificationEmailInput) {
	const inbox = smtpUser;
	const escapedSubject = escapeHtml(subject);
	const escapedName = escapeHtml(customerName);
	const escapedEmail = escapeHtml(customerEmail);
	const escapedMessage = formatParagraphs(message);

	return sendEmail({
		to: inbox,
		from: inbox,
		replyTo: customerEmail,
		subject: `New contact form submission: ${subject}`,
		text: [
			"New contact form submission",
			"",
			`Name: ${customerName}`,
			`Email: ${customerEmail}`,
			`Subject: ${subject}`,
			"",
			"Message:",
			message,
		].join("\n"),
		html: [
			"<p><strong>New contact form submission</strong></p>",
			`<ul><li><strong>Name:</strong> ${escapedName}</li><li><strong>Email:</strong> ${escapedEmail}</li><li><strong>Subject:</strong> ${escapedSubject}</li></ul>`,
			`<p><strong>Message:</strong></p><p>${escapedMessage}</p>`,
		].join(""),
		templateName: "contact_form_submission",
	});
}

export async function sendVerificationEmail({ user, url }: VerificationEmailInput) {
	const displayName = user.name?.trim() || "there";
	const escapedUrl = escapeHtml(url);

	return sendEmail({
		to: user.email,
		subject: "Verify your Protomass 3D email",
		text: [
			`Hi ${displayName},`,
			"",
			"We sent a verification link for your Protomass 3D account.",
			"",
			`Verify your email here: ${url}`,
			"",
			"If you did not create this account, you can ignore this message.",
			"",
			"Thanks,",
			"Protomass 3D",
		].join("\n"),
		html: [
			`<p>Hi ${escapeHtml(displayName)},</p>`,
			"<p>We sent a verification link for your Protomass 3D account.</p>",
			`<p><a href="${escapedUrl}">Verify your email</a></p>`,
			"<p>If you did not create this account, you can ignore this message.</p>",
		].join(""),
		templateName: "email_verification",
	});
}

type PasswordResetEmailInput = {
	user: {
		name: string;
		email: string;
	};
	url: string;
};

export async function sendPasswordResetEmail({ user, url }: PasswordResetEmailInput) {
	const displayName = user.name?.trim() || "there";
	const escapedUrl = escapeHtml(url);

	return sendEmail({
		to: user.email,
		subject: "Reset your Protomass 3D password",
		text: [
			`Hi ${displayName},`,
			"",
			"We received a request to reset your password for your Protomass 3D account.",
			"",
			`Reset your password here: ${url}`,
			"",
			"If you did not request this email, you can ignore it safely.",
			"",
			"Thanks,",
			"Protomass 3D",
		].join("\n"),
		html: [
			`<p>Hi ${escapeHtml(displayName)},</p>`,
			"<p>We received a request to reset your password for your Protomass 3D account.</p>",
			`<p><a href="${escapedUrl}">Reset your password</a></p>`,
			"<p>If you did not request this email, you can ignore it safely.</p>",
		].join(""),
		templateName: "password_reset",
	});
}
