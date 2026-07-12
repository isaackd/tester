import "dotenv/config";
import type { CustomerCreateOutput, Invoice } from "./api";
import type { Logger } from "pino";

import { hasAuditEvent, logAuditEvent } from "../audit";
import { db } from "../db";
import { user as userTable } from "../db/authSchema";
import { orders } from "../db/schema";
import type { OrderWithUser } from "../db/types";
import { eq } from "drizzle-orm";
import { sendPaymentReceivedEmail } from "../email";
import { logger as baseLogger, runLoggedDbOperation, summarizeText } from "../logger";

const WAVE_API_URL = "https://gql.waveapps.com/graphql/public";
const WAVE_API_KEY = process.env.AUTH_WAVE_TOKEN!;
const BUSINESS_ID = process.env.WAVE_BUSINESS_ID!;
const WAVE_DOCUMENT_CURRENCY = "CAD";

function requireEnv(name: string) {
	const value = process.env[name];
	if (!value) {
		throw new Error(`Missing required Wave environment variable: ${name}`);
	}

	return value;
}

const WAVE_PRODUCT_ID_PRINTING = requireEnv("WAVE_PRODUCT_ID_PRINTING");
const WAVE_PRODUCT_ID_SHIPPING = requireEnv("WAVE_PRODUCT_ID_SHIPPING");

export async function getDefaultEmail() {
	const data = await fetch("https://gql.waveapps.com/graphql/public", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${WAVE_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			query: `query { user { id defaultEmail } }`,
			variables: {},
		}),
	}).then((r) => r.json());

	baseLogger.debug(
		{ service: "wave", operation: "get_default_email", hasData: Boolean(data) },
		"external.request.completed"
	);
}

interface WaveCustomer {
	id: string;
	name: string;
	email: string;
}

type WaveDocument = {
	id: string;
	status: string;
	viewUrl: string;
};

type WaveInvoiceCreateResponse = {
	invoiceCreate: {
		didSucceed: boolean;
		inputErrors: { message: string; path: string[] }[];
		invoice: WaveDocument;
	};
};

type WaveInvoicePatchResponse = {
	invoicePatch: {
		didSucceed: boolean;
		inputErrors: { message: string; path: string[] }[];
		invoice: WaveDocument;
	};
};

type WaveInvoiceApproveResponse = {
	invoiceApprove: {
		didSucceed: boolean;
		inputErrors: { message: string; path: string[] }[];
		invoice: WaveDocument;
	};
};

type WaveInvoiceMarkSentResponse = {
	invoiceMarkSent: {
		didSucceed: boolean;
		inputErrors: { message: string; path: string[] }[];
		invoice: WaveDocument;
	};
};

type WaveEstimateCreateResponse = {
	estimateCreate: {
		didSucceed: boolean;
		inputErrors: { message: string; path: string[] }[];
		estimate: WaveDocument;
	};
};

type WaveEstimateApproveResponse = {
	estimateApprove: {
		didSucceed: boolean;
		inputErrors: { message: string; path: string[] }[];
		estimate: WaveDocument;
	};
};

type WaveEstimateConvertResponse = {
	convertEstimateToInvoice: {
		didSucceed: boolean;
		inputErrors: { message: string; path: string[] }[];
		invoiceId: string;
	};
};

type WaveMutationInputError = {
	message: string;
	path: string[];
};

type WaveUser = {
	id: string;
	name: string;
	email: string;
	waveCustomerId?: string | null;
};

export type WaveInvoiceLineItem = {
	description: string;
	amount: number;
	productId: string;
	quantity?: number;
	taxes?: WaveLineItemTax[];
};

type WaveLineItemTax = {
	salesTaxId: string;
	rate: number;
	amount?: number;
};

type WaveDocumentType = "invoice" | "estimate";

type WaveTaxEnvConfig = {
	envName: string;
	rate: number;
};

const WAVE_TAX_ENV_CONFIG_BY_PROVINCE: Record<string, WaveTaxEnvConfig[]> = {
	AB: [{ envName: "WAVE_TAX_AB_GST_ID", rate: 0.05 }],
	BC: [{ envName: "WAVE_TAX_BC_GST_ID", rate: 0.05 }],
	MB: [{ envName: "WAVE_TAX_MB_GST_ID", rate: 0.05 }],
	NB: [{ envName: "WAVE_TAX_NB_HST_ID", rate: 0.15 }],
	NL: [{ envName: "WAVE_TAX_NL_HST_ID", rate: 0.15 }],
	NS: [{ envName: "WAVE_TAX_NS_HST_ID", rate: 0.14 }],
	NT: [{ envName: "WAVE_TAX_NT_GST_ID", rate: 0.05 }],
	NU: [{ envName: "WAVE_TAX_NU_GST_ID", rate: 0.05 }],
	ON: [{ envName: "WAVE_TAX_ON_HST_ID", rate: 0.13 }],
	PE: [{ envName: "WAVE_TAX_PE_HST_ID", rate: 0.15 }],
	QC: [{ envName: "WAVE_TAX_QC_GST_ID", rate: 0.05 }],
	SK: [{ envName: "WAVE_TAX_SK_GST_ID", rate: 0.05 }],
	YT: [{ envName: "WAVE_TAX_YT_GST_ID", rate: 0.05 }],
};

function buildWaveDocumentItem(item: WaveInvoiceLineItem, documentType: WaveDocumentType) {
	return {
		productId: item.productId,
		description: item.description,
		unitPrice: item.amount.toFixed(2),
		quantity: item.quantity ?? 1,
		taxes:
			item.taxes?.map((tax) =>
				documentType === "invoice" && tax.amount != null
					? { salesTaxId: tax.salesTaxId, amount: tax.amount.toFixed(2) }
					: { salesTaxId: tax.salesTaxId }
			) ?? [],
	};
}

export const WAVE_PRODUCT_IDS = {
	printing: WAVE_PRODUCT_ID_PRINTING,
	shipping: WAVE_PRODUCT_ID_SHIPPING,
} as const;

function getWaveTaxesForProvince(provinceCode: string | null | undefined): WaveLineItemTax[] {
	if (!provinceCode) {
		return [];
	}

	const config = WAVE_TAX_ENV_CONFIG_BY_PROVINCE[provinceCode];
	if (!config) {
		throw new Error(`Missing Wave tax mapping for province ${provinceCode}.`);
	}

	return config.map((tax) => ({
		salesTaxId: requireEnv(tax.envName),
		rate: tax.rate,
	}));
}

function allocateExactTaxAmounts(args: {
	lineItems: Array<{ amountCents: number; taxes: WaveLineItemTax[] }>;
	totalTaxAmountCents: number;
}) {
	const entries = args.lineItems.flatMap((item, itemIndex) =>
		item.taxes.map((tax, taxIndex) => {
			const rawAmount = item.amountCents * tax.rate;
			return {
				itemIndex,
				taxIndex,
				rawAmount,
				baseAmountCents: Math.floor(rawAmount),
				fractionalAmount: rawAmount - Math.floor(rawAmount),
			};
		})
	);

	const baseTotal = entries.reduce((sum, entry) => sum + entry.baseAmountCents, 0);
	let remainingCents = Math.max(0, args.totalTaxAmountCents - baseTotal);

	entries
		.slice()
		.sort((a, b) => b.fractionalAmount - a.fractionalAmount)
		.forEach((entry) => {
			if (remainingCents <= 0) {
				return;
			}

			entry.baseAmountCents += 1;
			remainingCents -= 1;
		});

	return entries;
}

export function buildWaveOrderLineItems(args: {
	quantity: number;
	subtotalAmountCents: number;
	shippingAmountCents: number;
	taxAmountCents: number;
	taxProvince?: string | null;
	modelFileName?: string | null;
}) {
	const printDescription = args.modelFileName?.trim() || "Custom 3D print";

	const baseItems = [
		{
			description: printDescription,
			amount: args.subtotalAmountCents / 100,
			amountCents: args.subtotalAmountCents,
			productId: WAVE_PRODUCT_IDS.printing,
		},
		{
			description: "",
			amount: args.shippingAmountCents / 100,
			amountCents: args.shippingAmountCents,
			productId: WAVE_PRODUCT_IDS.shipping,
		},
	].filter((item) => item.amount > 0);

	const provinceTaxes = getWaveTaxesForProvince(args.taxProvince);
	if (provinceTaxes.length === 0 || args.taxAmountCents <= 0) {
		return baseItems.map(({ amountCents: _amountCents, ...item }) => item);
	}

	const taxableItems = baseItems.map((item) => ({
		...item,
		taxes: provinceTaxes.map((tax) => ({ ...tax })),
	}));
	const allocatedTaxes = allocateExactTaxAmounts({
		lineItems: taxableItems.map((item) => ({
			amountCents: item.amountCents,
			taxes: item.taxes,
		})),
		totalTaxAmountCents: args.taxAmountCents,
	});

	for (const entry of allocatedTaxes) {
		taxableItems[entry.itemIndex].taxes[entry.taxIndex].amount = entry.baseAmountCents / 100;
	}

	return taxableItems.map(({ amountCents: _amountCents, ...item }) => item);
}

type WaveLogContext = {
	logger?: Logger;
	requestId?: string;
	userId?: string;
	actorType?: "user" | "admin" | "system";
	actorUserId?: string | null;
	targetUserId?: string | null;
	quoteId?: number;
	orderId?: number;
	modelId?: string;
	invoiceId?: string;
	orderPublicId?: string;
	amountCents?: number;
	waveCustomerId?: string | null;
};

export class WaveApiError extends Error {
	readonly code?: string;
	readonly operation: string;
	readonly isRetryable: boolean;
	readonly requestId?: string;

	constructor(args: {
		message: string;
		operation: string;
		code?: string;
		isRetryable?: boolean;
		requestId?: string;
	}) {
		super(args.message);
		this.name = "WaveApiError";
		this.code = args.code;
		this.operation = args.operation;
		this.isRetryable = args.isRetryable ?? false;
		this.requestId = args.requestId;
	}
}

class WaveMutationError extends Error {
	readonly operation: string;
	readonly requestId?: string;
	readonly inputErrors: WaveMutationInputError[];
	readonly responseSummary?: Record<string, unknown>;

	constructor(args: {
		message: string;
		operation: string;
		requestId?: string;
		inputErrors?: WaveMutationInputError[];
		responseSummary?: Record<string, unknown>;
	}) {
		super(args.message);
		this.name = "WaveMutationError";
		this.operation = args.operation;
		this.requestId = args.requestId;
		this.inputErrors = args.inputErrors ?? [];
		this.responseSummary = args.responseSummary;
	}
}

function summarizeWaveMutationInputErrors(inputErrors: WaveMutationInputError[]) {
	if (inputErrors.length === 0) {
		return "Wave returned didSucceed=false with no inputErrors.";
	}

	return inputErrors
		.map((error) => {
			const path = error.path.length > 0 ? ` (${error.path.join(".")})` : "";
			return `${error.message}${path}`;
		})
		.join("; ");
}

function summarizeWaveDocumentItems(lineItems: WaveInvoiceLineItem[]) {
	return lineItems.map((item) => ({
		description: summarizeText(item.description, 120),
		productId: item.productId,
		quantity: item.quantity ?? 1,
		unitPrice: item.amount.toFixed(2),
		taxCount: item.taxes?.length ?? 0,
		taxes:
			item.taxes?.map((tax) => ({
				salesTaxId: tax.salesTaxId,
				rate: tax.rate,
				amount: tax.amount != null ? tax.amount.toFixed(2) : undefined,
			})) ?? [],
	}));
}

function summarizeWaveMutationItems(
	items: Array<{
		productId: string;
		description: string;
		unitPrice: string;
		quantity: number;
		taxes?: Array<{ salesTaxId: string; amount?: string }>;
	}>
) {
	return items.map((item) => ({
		productId: item.productId,
		description: summarizeText(item.description, 120),
		unitPrice: item.unitPrice,
		quantity: item.quantity,
		taxCount: item.taxes?.length ?? 0,
		taxes:
			item.taxes?.map((tax) => ({
				salesTaxId: tax.salesTaxId,
				amount: tax.amount,
			})) ?? [],
	}));
}

function assertWaveMutationSucceeded(args: {
	logger: Logger;
	context: WaveLogContext;
	operation: string;
	didSucceed: boolean;
	inputErrors: WaveMutationInputError[];
	responseSummary?: Record<string, unknown>;
	requestSummary?: Record<string, unknown>;
}) {
	if (args.didSucceed) {
		return;
	}

	const message = summarizeWaveMutationInputErrors(args.inputErrors);
	args.logger.error(
		{
			requestId: args.context.requestId,
			userId: args.context.userId,
			quoteId: args.context.quoteId,
			orderId: args.context.orderId,
			invoiceId: args.context.invoiceId,
			waveCustomerId: args.context.waveCustomerId ?? undefined,
			externalService: "wave",
			operation: args.operation,
			inputErrorCount: args.inputErrors.length,
			inputErrors: args.inputErrors,
			requestSummary: args.requestSummary,
			responseSummary: args.responseSummary,
		},
		"wave.mutation.failed"
	);

	throw new WaveMutationError({
		message,
		operation: args.operation,
		requestId: args.context.requestId,
		inputErrors: args.inputErrors,
		responseSummary: args.responseSummary,
	});
}

async function waveRequest<T>(
	query: string,
	variables?: Record<string, unknown>,
	context: WaveLogContext & { operation: string } = { operation: "unknown" }
): Promise<T> {
	const logger = context.logger ?? baseLogger;
	const startedAt = Date.now();

	try {
		const res = await fetch(WAVE_API_URL, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${WAVE_API_KEY}`,
			},
			body: JSON.stringify({ query, variables }),
		});
		const json = await res.json();
		if (json.errors) {
			const primaryError = Array.isArray(json.errors) ? json.errors[0] : undefined;
			const errorCode =
				primaryError &&
				typeof primaryError === "object" &&
				"extensions" in primaryError &&
				primaryError.extensions &&
				typeof primaryError.extensions === "object" &&
				"code" in primaryError.extensions &&
				typeof primaryError.extensions.code === "string"
					? primaryError.extensions.code
					: undefined;
			throw new WaveApiError({
				message: JSON.stringify(json.errors),
				operation: context.operation,
				code: errorCode,
				isRetryable: res.status >= 500 || errorCode === "INTERNAL_SERVER_ERROR",
				requestId: context.requestId,
			});
		}

		logger.info(
			{
				requestId: context.requestId,
				userId: context.userId,
				quoteId: context.quoteId,
				orderId: context.orderId,
				invoiceId: context.invoiceId,
				waveCustomerId: context.waveCustomerId ?? undefined,
				service: "wave",
				externalService: "wave",
				operation: context.operation,
				statusCode: res.status,
				durationMs: Date.now() - startedAt,
				retryCount: 0,
			},
			"external.request.completed"
		);

		return json.data;
	} catch (err) {
		logger.error(
			{
				err,
				requestId: context.requestId,
				userId: context.userId,
				quoteId: context.quoteId,
				orderId: context.orderId,
				invoiceId: context.invoiceId,
				waveCustomerId: context.waveCustomerId ?? undefined,
				service: "wave",
				externalService: "wave",
				operation: context.operation,
				durationMs: Date.now() - startedAt,
				retryCount: 0,
				errorCode: err instanceof Error ? summarizeText(err.message, 240) : undefined,
			},
			"external.request.failed"
		);
		throw err;
	}
}

async function createCustomer(user: WaveUser, context: WaveLogContext = {}): Promise<WaveCustomer> {
	if (!user) {
		throw new Error("Unable to create customer: missing user");
	}
	const mutation = `
        mutation ($input: CustomerCreateInput!) {
            customerCreate(input: $input) {
                didSucceed
                inputErrors { message path }
                customer { id name email }
            }
        }
    `;

	const variables = {
		input: { businessId: BUSINESS_ID, name: user.name, email: user.email },
	};

	const data = await waveRequest<{ customerCreate: CustomerCreateOutput }>(mutation, variables, {
		...context,
		operation: "customer_create",
	});
	if (!data.customerCreate.didSucceed) {
		throw new Error(JSON.stringify(data.customerCreate.inputErrors, null, 2));
	}

	await runLoggedDbOperation(
		context.logger ?? baseLogger,
		{ operation: "update", table: "user" },
		() =>
			db
				.update(userTable)
				.set({
					waveCustomerId: data.customerCreate.customer.id,
				})
				.where(eq(userTable.id, user.id))
	);

	return data.customerCreate.customer;
}

async function createInvoice(
	customerId: string,
	lineItems: WaveInvoiceLineItem[],
	context: WaveLogContext = {}
) {
	const logger = context.logger ?? baseLogger;
	const mutation = `
        mutation ($input: InvoiceCreateInput!) {
            invoiceCreate(input: $input) {
                didSucceed
                inputErrors { message path }
                invoice { id status viewUrl }
            }
        }
    `;

	const variables = {
		input: {
			businessId: BUSINESS_ID,
			customerId,
			currency: WAVE_DOCUMENT_CURRENCY,
			status: "SENT",
			poNumber: context.orderPublicId,
			items: lineItems.map((item) => buildWaveDocumentItem(item, "invoice")),
		},
	};

	const data = await waveRequest<WaveInvoiceCreateResponse>(mutation, variables, {
		...context,
		operation: "invoice_create",
		waveCustomerId: customerId,
	});
	assertWaveMutationSucceeded({
		logger,
		context: { ...context, waveCustomerId: customerId },
		operation: "invoice_create",
		didSucceed: data.invoiceCreate.didSucceed,
		inputErrors: data.invoiceCreate.inputErrors,
		requestSummary: {
			customerId,
			status: variables.input.status,
			poNumber: variables.input.poNumber,
			items: summarizeWaveMutationItems(variables.input.items),
		},
		responseSummary: data.invoiceCreate as unknown as Record<string, unknown>,
	});
	return data.invoiceCreate.invoice;
}

async function finalizeInvoiceForPayment(
	invoiceId: string,
	input: {
		poNumber?: string;
	},
	context: WaveLogContext = {}
) {
	const mutation = `
        mutation ($input: InvoicePatchInput!) {
            invoicePatch(input: $input) {
                didSucceed
                inputErrors { message path }
                invoice { id status viewUrl }
            }
        }
    `;

	const variables = {
		input: {
			id: invoiceId,
			...(input.poNumber ? { poNumber: input.poNumber } : {}),
		},
	};

	const data = await waveRequest<WaveInvoicePatchResponse>(mutation, variables, {
		...context,
		invoiceId,
		operation: "invoice_patch",
	});
	if (!data.invoicePatch.didSucceed) {
		throw new Error(JSON.stringify(data.invoicePatch.inputErrors, null, 2));
	}

	return data.invoicePatch.invoice;
}

async function approveInvoice(invoiceId: string, context: WaveLogContext = {}) {
	const logger = context.logger ?? baseLogger;
	const mutation = `
        mutation ($input: InvoiceApproveInput!) {
            invoiceApprove(input: $input) {
                didSucceed
                inputErrors { message path }
                invoice { id status viewUrl }
            }
        }
    `;

	const variables = {
		input: {
			invoiceId,
		},
	};

	const data = await waveRequest<WaveInvoiceApproveResponse>(mutation, variables, {
		...context,
		invoiceId,
		operation: "invoice_approve",
	});
	assertWaveMutationSucceeded({
		logger,
		context: { ...context, invoiceId },
		operation: "invoice_approve",
		didSucceed: data.invoiceApprove.didSucceed,
		inputErrors: data.invoiceApprove.inputErrors,
		requestSummary: variables.input,
		responseSummary: data.invoiceApprove as unknown as Record<string, unknown>,
	});

	return data.invoiceApprove.invoice;
}

async function markInvoiceSent(invoiceId: string, context: WaveLogContext = {}) {
	const logger = context.logger ?? baseLogger;
	const mutation = `
        mutation ($input: InvoiceMarkSentInput!) {
            invoiceMarkSent(input: $input) {
                didSucceed
                inputErrors { message path }
                invoice { id status viewUrl }
            }
        }
    `;

	const variables = {
		input: {
			invoiceId,
			sendMethod: "MARKED_SENT",
		},
	};

	const data = await waveRequest<WaveInvoiceMarkSentResponse>(mutation, variables, {
		...context,
		invoiceId,
		operation: "invoice_mark_sent",
	});
	assertWaveMutationSucceeded({
		logger,
		context: { ...context, invoiceId },
		operation: "invoice_mark_sent",
		didSucceed: data.invoiceMarkSent.didSucceed,
		inputErrors: data.invoiceMarkSent.inputErrors,
		requestSummary: variables.input,
		responseSummary: data.invoiceMarkSent as unknown as Record<string, unknown>,
	});

	return data.invoiceMarkSent.invoice;
}

async function createEstimate(
	customerId: string,
	lineItems: WaveInvoiceLineItem[],
	context: WaveLogContext = {}
) {
	const logger = context.logger ?? baseLogger;
	const mutation = `
        mutation ($input: EstimateCreateInput!) {
            estimateCreate(input: $input) {
                didSucceed
                inputErrors { message path }
                estimate { id status viewUrl }
            }
        }
    `;

	const variables = {
		input: {
			businessId: BUSINESS_ID,
			customerId,
			currency: WAVE_DOCUMENT_CURRENCY,
			status: "DRAFT",
			items: lineItems.map((item) => buildWaveDocumentItem(item, "estimate")),
		},
	};

	const data = await waveRequest<WaveEstimateCreateResponse>(mutation, variables, {
		...context,
		operation: "estimate_create",
		waveCustomerId: customerId,
	});
	assertWaveMutationSucceeded({
		logger,
		context: { ...context, waveCustomerId: customerId },
		operation: "estimate_create",
		didSucceed: data.estimateCreate.didSucceed,
		inputErrors: data.estimateCreate.inputErrors,
		requestSummary: {
			customerId,
			status: variables.input.status,
			items: summarizeWaveMutationItems(variables.input.items),
		},
		responseSummary: data.estimateCreate as unknown as Record<string, unknown>,
	});

	return approveEstimate(data.estimateCreate.estimate.id, {
		...context,
		waveCustomerId: customerId,
	});
}

async function approveEstimate(estimateId: string, context: WaveLogContext = {}) {
	const mutation = `
        mutation ($input: EstimateApproveInput!) {
            estimateApprove(input: $input) {
                didSucceed
                inputErrors { message path }
                estimate { id status viewUrl }
            }
        }
    `;

	const variables = {
		input: {
			estimateId,
		},
	};

	const data = await waveRequest<WaveEstimateApproveResponse>(mutation, variables, {
		...context,
		operation: "estimate_approve",
	});
	if (!data.estimateApprove.didSucceed) {
		throw new Error(JSON.stringify(data.estimateApprove.inputErrors, null, 2));
	}

	return data.estimateApprove.estimate;
}

async function convertEstimateToInvoice(estimateId: string, context: WaveLogContext = {}) {
	const mutation = `
        mutation ($input: ConvertEstimateToInvoiceInput!) {
            convertEstimateToInvoice(input: $input) {
                didSucceed
                inputErrors { message path }
                invoiceId
            }
        }
    `;

	const variables = {
		input: {
			estimateId,
		},
	};

	const data = await waveRequest<WaveEstimateConvertResponse>(mutation, variables, {
		...context,
		operation: "estimate_convert_to_invoice",
	});
	if (!data.convertEstimateToInvoice.didSucceed) {
		throw new Error(JSON.stringify(data.convertEstimateToInvoice.inputErrors, null, 2));
	}

	return data.convertEstimateToInvoice.invoiceId;
}

async function ensureWaveCustomerId(user: WaveUser, context: WaveLogContext = {}) {
	let waveCustomerId = user?.waveCustomerId;

	if (!waveCustomerId) {
		const customer = await createCustomer(user, context);
		waveCustomerId = customer.id;
	}

	return waveCustomerId;
}

function buildWaveDocumentAuditMessage(
	documentType: "invoice" | "estimate",
	context: WaveLogContext,
	documentId: string
) {
	if (documentType === "estimate") {
		return context.orderId != null
			? `Estimate ${documentId} was created for order #${context.orderId}.`
			: `Estimate ${documentId} was created for the quote checkout flow.`;
	}

	return context.orderId != null
		? `Invoice ${documentId} was created for order #${context.orderId}.`
		: `Invoice ${documentId} was created for the quote checkout flow.`;
}

async function createWaveDocumentForOrder(
	documentType: "invoice" | "estimate",
	user: WaveUser,
	lineItems: WaveInvoiceLineItem[],
	context: WaveLogContext = {}
) {
	const logger = context.logger ?? baseLogger;
	const startedAt = Date.now();
	const documentTotal = lineItems.reduce(
		(sum, item) => sum + item.amount * (item.quantity ?? 1),
		0
	);
	const eventPrefix = documentType === "invoice" ? "invoice" : "estimate";
	logger.info(
		{
			requestId: context.requestId,
			userId: context.userId ?? user.id,
			quoteId: context.quoteId,
			orderId: context.orderId,
			amountCents: context.amountCents,
			currency: WAVE_DOCUMENT_CURRENCY,
			externalService: "wave",
		},
		`${eventPrefix}.create.started`
	);

	let waveCustomerId = user?.waveCustomerId;

	try {
		waveCustomerId = await ensureWaveCustomerId(user, context);
		const document =
			documentType === "invoice"
				? await createInvoice(waveCustomerId, lineItems, context)
				: await createEstimate(waveCustomerId, lineItems, context);
		logger.info(
			{
				requestId: context.requestId,
				userId: context.userId ?? user.id,
				quoteId: context.quoteId,
				orderId: context.orderId,
				invoiceId: documentType === "invoice" ? document.id : undefined,
				waveCustomerId,
				amountCents: context.amountCents ?? Math.round(documentTotal * 100),
				currency: WAVE_DOCUMENT_CURRENCY,
				status: document.status,
				durationMs: Date.now() - startedAt,
				externalService: "wave",
			},
			`${eventPrefix}.create.completed`
		);
		await logAuditEvent({
			eventName: `${eventPrefix}.created`,
			actorType: context.actorType ?? "system",
			actorUserId: context.actorUserId ?? null,
			targetUserId: context.targetUserId ?? context.userId ?? user.id,
			quoteId: context.quoteId,
			orderId: context.orderId,
			modelId: context.modelId,
			invoiceId: documentType === "invoice" ? document.id : undefined,
			severity: "info",
			message: buildWaveDocumentAuditMessage(documentType, context, document.id),
			metadata: {
				amountCents: context.amountCents ?? Math.round(documentTotal * 100),
				currency: WAVE_DOCUMENT_CURRENCY,
				status: document.status,
				documentType,
			},
			requestId: context.requestId,
		});
		return document;
	} catch (err) {
		logger.error(
			{
				err,
				requestId: context.requestId,
				userId: context.userId ?? user.id,
				quoteId: context.quoteId,
				orderId: context.orderId,
				waveCustomerId,
				amountCents: context.amountCents,
				currency: WAVE_DOCUMENT_CURRENCY,
				durationMs: Date.now() - startedAt,
				externalService: "wave",
				operation:
					err instanceof WaveApiError || err instanceof WaveMutationError
						? err.operation
						: undefined,
				inputErrorCount: err instanceof WaveMutationError ? err.inputErrors.length : undefined,
				inputErrors: err instanceof WaveMutationError ? err.inputErrors : undefined,
				responseSummary: err instanceof WaveMutationError ? err.responseSummary : undefined,
			},
			`${eventPrefix}.create.failed`
		);
		throw err;
	}
}

export async function createWaveInvoiceForOrder(
	user: WaveUser,
	lineItems: WaveInvoiceLineItem[],
	context: WaveLogContext = {}
) {
	const invoice = await createWaveDocumentForOrder("invoice", user, lineItems, context);
	const logger = context.logger ?? baseLogger;
	logger.info(
		{
			requestId: context.requestId,
			userId: context.userId ?? user.id,
			quoteId: context.quoteId,
			orderId: context.orderId,
			invoiceId: invoice.id,
			externalService: "wave",
		},
		"invoice.sent"
	);
	await logAuditEvent({
		eventName: "invoice.sent",
		actorType: context.actorType ?? "system",
		actorUserId: context.actorUserId ?? null,
		targetUserId: context.targetUserId ?? context.userId ?? user.id,
		quoteId: context.quoteId,
		orderId: context.orderId,
		modelId: context.modelId,
		invoiceId: invoice.id,
		severity: "info",
		message: `Invoice ${invoice.id} was sent to the customer.`,
		metadata: {
			status: invoice.status,
		},
		requestId: context.requestId,
	});
	return invoice as Invoice;
}

export async function createWaveEstimateForOrder(
	user: WaveUser,
	lineItems: WaveInvoiceLineItem[],
	context: WaveLogContext = {}
) {
	return createWaveDocumentForOrder("estimate", user, lineItems, context);
}

export async function convertWaveEstimateToInvoiceForOrder(
	user: WaveUser,
	estimateId: string,
	context: WaveLogContext = {}
) {
	const logger = context.logger ?? baseLogger;
	const startedAt = Date.now();
	logger.info(
		{
			requestId: context.requestId,
			userId: context.userId ?? user.id,
			quoteId: context.quoteId,
			orderId: context.orderId,
			invoiceId: context.invoiceId,
			externalService: "wave",
			estimateId,
		},
		"estimate.convert_to_invoice.started"
	);

	const waveCustomerId = await ensureWaveCustomerId(user, context);
	const invoiceId = await convertEstimateToInvoice(estimateId, {
		...context,
		waveCustomerId,
	});

	let invoice: Awaited<ReturnType<typeof checkInvoiceStatus>> = null;
	for (let attempt = 0; attempt < 5; attempt += 1) {
		invoice = await checkInvoiceStatus(invoiceId, {
			customerId: waveCustomerId,
			delayMs: 250,
			logger,
			requestId: context.requestId,
			userId: context.userId ?? user.id,
			orderId: context.orderId,
		});
		if (invoice?.viewUrl) {
			break;
		}

		await sleep(500);
	}

	if (!invoice?.viewUrl) {
		throw new Error(`Converted invoice ${invoiceId} could not be loaded from Wave.`);
	}

	let finalizedInvoice: { id: string; status: string; viewUrl: string } = invoice;

	if (context.orderPublicId) {
		finalizedInvoice = await finalizeInvoiceForPayment(
			invoice.id,
			{
				poNumber: context.orderPublicId,
			},
			{
				...context,
				invoiceId: invoice.id,
				waveCustomerId,
			}
		);
	}

	if (finalizedInvoice.status === "DRAFT" || finalizedInvoice.status === "SAVED") {
		finalizedInvoice = await approveInvoice(finalizedInvoice.id, {
			...context,
			invoiceId: finalizedInvoice.id,
			waveCustomerId,
		});
	}

	if (finalizedInvoice.status !== "SENT" && finalizedInvoice.status !== "VIEWED") {
		finalizedInvoice = await markInvoiceSent(finalizedInvoice.id, {
			...context,
			invoiceId: finalizedInvoice.id,
			waveCustomerId,
		});
	}

	logger.info(
		{
			requestId: context.requestId,
			userId: context.userId ?? user.id,
			quoteId: context.quoteId,
			orderId: context.orderId,
			invoiceId: finalizedInvoice.id,
			waveCustomerId,
			status: finalizedInvoice.status,
			durationMs: Date.now() - startedAt,
			externalService: "wave",
			estimateId,
		},
		"estimate.convert_to_invoice.completed"
	);
	await logAuditEvent({
		eventName: "invoice.sent",
		actorType: context.actorType ?? "system",
		actorUserId: context.actorUserId ?? null,
		targetUserId: context.targetUserId ?? context.userId ?? user.id,
		quoteId: context.quoteId,
		orderId: context.orderId,
		modelId: context.modelId,
		invoiceId: finalizedInvoice.id,
		severity: "info",
		message: `Invoice ${finalizedInvoice.id} was created from estimate ${estimateId}.`,
		metadata: {
			status: finalizedInvoice.status,
			estimateId,
			conversionSource: "estimate",
		},
		requestId: context.requestId,
	});

	return finalizedInvoice satisfies { id: string; status: string; viewUrl: string };
}

export async function getProducts() {
	const query = `
query GetProducts($businessId: ID!) {
  business(id: $businessId) {
    products {
      edges {
        node {
          id
          name
          description
          unitPrice
        }
      }
    }
  }
}`;

	const variables = {
		businessId: BUSINESS_ID,
	};

	const res = await fetch("https://gql.waveapps.com/graphql/public", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${WAVE_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({ query, variables }),
	});

	await res.json();
}

function sleep(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Paginated invoice search with optional customer filter.
 * Adds delay between requests to respect Wave API rate limits.
 */
export async function checkInvoiceStatus(
	invoiceId: string,
	options?: {
		customerId?: string;
		delayMs?: number;
		logger?: Logger;
		requestId?: string;
		userId?: string;
		orderId?: number;
	}
): Promise<{
	id: string;
	status: string;
	createdAt: string;
	total: string;
	viewUrl: string;
} | null> {
	let page = 1;
	const pageSize = 100;
	const delayMs = options?.delayMs ?? 500; // half-second delay default
	const logger = options?.logger ?? baseLogger;
	const startedAt = Date.now();

	while (true) {
		const query = `
			query ($businessId: ID!, $page: Int!, $pageSize: Int!) {
				business(id: $businessId) {
					invoices(page: $page, pageSize: $pageSize) {
						pageInfo {
							currentPage
							totalPages
						}
						edges {
							node {
								id
								status
								viewUrl
								customer {
									id
								}
								createdAt
								total {
									value
								}
							}
						}
					}
				}
			}
		`;

		const variables = { businessId: BUSINESS_ID, page, pageSize };

		const data = await waveRequest<{
			business: {
				invoices: {
					pageInfo: { currentPage: number; totalPages: number };
					edges: {
						node: {
							id: string;
							status: string;
							viewUrl: string;
							createdAt: string;
							total: { value: string };
							customer: { id: string | null };
						};
					}[];
				};
			};
		}>(query, variables, {
			logger,
			requestId: options?.requestId,
			userId: options?.userId,
			orderId: options?.orderId,
			invoiceId,
			waveCustomerId: options?.customerId,
			operation: "invoice_status_list",
		});

		const invoices = data.business.invoices.edges;

		const filtered = options?.customerId
			? invoices.filter((edge) => edge.node.customer?.id === options.customerId)
			: invoices;

		const found = filtered.find((edge) => edge.node.id === invoiceId);
		if (found) {
			logger.info(
				{
					requestId: options?.requestId,
					userId: options?.userId,
					orderId: options?.orderId,
					invoiceId,
					waveCustomerId: options?.customerId,
					status: found.node.status,
					durationMs: Date.now() - startedAt,
					externalService: "wave",
				},
				"invoice.payment_status_checked"
			);
			return {
				id: found.node.id,
				status: found.node.status,
				createdAt: found.node.createdAt,
				total: found.node.total.value,
				viewUrl: found.node.viewUrl,
			};
		}

		const { currentPage, totalPages } = data.business.invoices.pageInfo;
		if (currentPage >= totalPages) {
			break;
		}

		page++;
		await sleep(delayMs);
	}

	logger.warn(
		{
			requestId: options?.requestId,
			userId: options?.userId,
			orderId: options?.orderId,
			invoiceId,
			waveCustomerId: options?.customerId,
			durationMs: Date.now() - startedAt,
			externalService: "wave",
		},
		"invoice.payment_status_check_failed"
	);

	return null;
}

export async function checkAndUpdateInvoiceStatus(
	order: OrderWithUser,
	context: WaveLogContext = {}
) {
	const logger = context.logger ?? baseLogger;
	if (!order?.waveInvoiceId || !order.user?.waveCustomerId) {
		logger.warn(
			{
				orderId: order?.id,
				userId: order?.userId,
				invoiceId: order?.waveInvoiceId,
				waveCustomerId: order?.user?.waveCustomerId,
				requestId: context.requestId,
			},
			"invoice.payment_status_check_failed"
		);
		return;
	}

	const invoiceData = await checkInvoiceStatus(order.waveInvoiceId, {
		customerId: order.user.waveCustomerId,
		logger,
		requestId: context.requestId,
		userId: order.userId ?? undefined,
		orderId: order.id,
	});

	if (!invoiceData) {
		return;
	}

	await runLoggedDbOperation(logger, { operation: "update", table: "orders" }, () =>
		db
			.update(orders)
			.set({
				invoiceStatus: invoiceData.status,
				paidAt:
					invoiceData.status.toLowerCase() === "paid"
						? (order.paidAt ?? new Date())
						: (order.paidAt ?? null),
			})
			.where(eq(orders.id, order.id))
	);

	if (invoiceData.status.toLowerCase() === "paid") {
		const alreadyLogged = await hasAuditEvent({
			eventName: "invoice.marked_paid",
			orderId: order.id,
			invoiceId: order.waveInvoiceId,
		});

		logger.info(
			{
				requestId: context.requestId,
				userId: order.userId ?? undefined,
				orderId: order.id,
				invoiceId: order.waveInvoiceId,
				status: invoiceData.status,
				externalService: "wave",
			},
			"invoice.marked_paid"
		);
		if (!alreadyLogged) {
			await logAuditEvent({
				eventName: "invoice.marked_paid",
				actorType: context.actorType ?? "system",
				actorUserId: context.actorUserId ?? null,
				targetUserId: context.targetUserId ?? order.userId ?? undefined,
				orderId: order.id,
				quoteId: order.quoteId,
				invoiceId: order.waveInvoiceId,
				severity: "info",
				message: `Invoice ${order.waveInvoiceId} was marked paid.`,
				metadata: {
					status: invoiceData.status,
				},
				requestId: context.requestId,
			});
		}

		const alreadySentPaidEmail = await hasAuditEvent({
			eventName: "email.payment_received.sent",
			orderId: order.id,
			invoiceId: order.waveInvoiceId,
		});

		if (!alreadySentPaidEmail && order.user?.email) {
			try {
				const orderPublicId = context.orderPublicId ?? order.publicId;
				const orderUrl = process.env.BETTER_AUTH_BASE_URL
					? `${process.env.BETTER_AUTH_BASE_URL}/orders/${orderPublicId}`
					: null;
				await sendPaymentReceivedEmail({
					orderId: orderPublicId,
					customerEmail: order.user.email,
					customerName: order.user.name,
					invoiceUrl: order.waveInvoiceViewUrl,
					orderUrl,
				});
				await logAuditEvent({
					eventName: "email.payment_received.sent",
					actorType: context.actorType ?? "system",
					actorUserId: context.actorUserId ?? null,
					targetUserId: context.targetUserId ?? order.userId ?? undefined,
					orderId: order.id,
					quoteId: order.quoteId,
					invoiceId: order.waveInvoiceId,
					severity: "info",
					message: `Payment confirmation email was sent for order ${orderPublicId}.`,
					requestId: context.requestId,
				});
			} catch (emailError) {
				logger.error(
					{
						err: emailError,
						requestId: context.requestId,
						userId: order.userId ?? undefined,
						orderId: order.id,
						invoiceId: order.waveInvoiceId,
					},
					"email.send.failed"
				);
			}
		}
	}
}
