import { beforeEach, describe, expect, it, vi } from "vitest";

const {
	fetchMock,
	logAuditEventMock,
	hasAuditEventMock,
	sendPaymentReceivedEmailMock,
	runLoggedDbOperationMock,
	summarizeTextMock,
} = vi.hoisted(() => ({
	fetchMock: vi.fn(),
	logAuditEventMock: vi.fn(),
	hasAuditEventMock: vi.fn(),
	sendPaymentReceivedEmailMock: vi.fn(),
	runLoggedDbOperationMock: vi.fn(),
	summarizeTextMock: vi.fn((value: string | null | undefined) => value ?? undefined),
}));

vi.mock("../../src/lib/server/audit", () => ({
	logAuditEvent: logAuditEventMock,
	hasAuditEvent: hasAuditEventMock,
}));

vi.mock("../../src/lib/server/db", () => ({
	db: {},
}));

vi.mock("../../src/lib/server/db/authSchema", () => ({
	user: {},
}));

vi.mock("../../src/lib/server/db/schema", () => ({
	orders: {},
}));

vi.mock("../../src/lib/server/email", () => ({
	sendPaymentReceivedEmail: sendPaymentReceivedEmailMock,
}));

vi.mock("../../src/lib/server/logger", () => ({
	logger: {
		info: vi.fn(),
		error: vi.fn(),
		warn: vi.fn(),
		debug: vi.fn(),
		child: vi.fn(),
	},
	runLoggedDbOperation: runLoggedDbOperationMock,
	summarizeText: summarizeTextMock,
}));

type WaveModule = typeof import("../../src/lib/server/wave/index");

async function loadWaveModule(): Promise<WaveModule> {
	vi.resetModules();
	process.env.AUTH_WAVE_TOKEN = "test-wave-token";
	process.env.WAVE_BUSINESS_ID = "business-123";
	process.env.WAVE_PRODUCT_ID_PRINTING = "product-printing";
	process.env.WAVE_PRODUCT_ID_SHIPPING = "product-shipping";
	process.env.WAVE_TAX_ON_HST_ID = "tax-on-hst";
	globalThis.fetch = fetchMock as typeof fetch;
	return import("../../src/lib/server/wave/index");
}

function mockWaveResponse(data: unknown, status = 200) {
	fetchMock.mockResolvedValueOnce({
		status,
		json: async () => ({ data }),
	} as Response);
}

function getRequestBody(callIndex: number) {
	const [, init] = fetchMock.mock.calls[callIndex] as [string, RequestInit];
	return JSON.parse(String(init.body)) as {
		query: string;
		variables: Record<string, { items?: unknown[] }>;
	};
}

describe("Wave document creation", () => {
	beforeEach(() => {
		fetchMock.mockReset();
		logAuditEventMock.mockReset();
		hasAuditEventMock.mockReset();
		sendPaymentReceivedEmailMock.mockReset();
		runLoggedDbOperationMock.mockReset();
		summarizeTextMock.mockClear();
	});

	it("creates an estimate with tax ids only, then approves it", async () => {
		const { createWaveEstimateForOrder, buildWaveOrderLineItems } = await loadWaveModule();

		mockWaveResponse({
			estimateCreate: {
				didSucceed: true,
				inputErrors: [],
				estimate: {
					id: "estimate-1",
					status: "DRAFT",
					viewUrl: "https://wave.test/estimates/1",
				},
			},
		});
		mockWaveResponse({
			estimateApprove: {
				didSucceed: true,
				inputErrors: [],
				estimate: {
					id: "estimate-1",
					status: "APPROVED",
					viewUrl: "https://wave.test/estimates/1",
				},
			},
		});

		const lineItems = buildWaveOrderLineItems({
			quantity: 1,
			subtotalAmountCents: 4_339,
			shippingAmountCents: 0,
			taxAmountCents: 564,
			taxProvince: "ON",
			modelFileName: "IN 174226 mm3.step",
		});

		const result = await createWaveEstimateForOrder(
			{
				id: "user-1",
				name: "Taylor",
				email: "taylor@example.com",
				waveCustomerId: "customer-123",
			},
			lineItems,
			{
				requestId: "request-1",
				userId: "user-1",
				quoteId: 6,
				amountCents: 4_903,
			}
		);

		expect(result).toEqual({
			id: "estimate-1",
			status: "APPROVED",
			viewUrl: "https://wave.test/estimates/1",
		});
		expect(fetchMock).toHaveBeenCalledTimes(2);

		const createBody = getRequestBody(0);
		expect(createBody.query).toContain("estimateCreate");
		expect(createBody.variables).toEqual({
			input: {
				businessId: "business-123",
				customerId: "customer-123",
				currency: "CAD",
				status: "DRAFT",
				items: [
					{
						productId: "product-printing",
						description: "IN 174226 mm3.step",
						unitPrice: "43.39",
						quantity: 1,
						taxes: [{ salesTaxId: "tax-on-hst" }],
					},
				],
			},
		});

		const approveBody = getRequestBody(1);
		expect(approveBody.query).toContain("estimateApprove");
		expect(approveBody.variables).toEqual({
			input: {
				estimateId: "estimate-1",
			},
		});
	});

	it("creates an invoice with explicit tax amounts and po number", async () => {
		const { createWaveInvoiceForOrder, buildWaveOrderLineItems } = await loadWaveModule();

		mockWaveResponse({
			invoiceCreate: {
				didSucceed: true,
				inputErrors: [],
				invoice: {
					id: "invoice-1",
					status: "SENT",
					viewUrl: "https://wave.test/invoices/1",
				},
			},
		});

		const lineItems = buildWaveOrderLineItems({
			quantity: 1,
			subtotalAmountCents: 4_339,
			shippingAmountCents: 250,
			taxAmountCents: 596,
			taxProvince: "ON",
			modelFileName: "Bracket.step",
		});

		const result = await createWaveInvoiceForOrder(
			{
				id: "user-1",
				name: "Taylor",
				email: "taylor@example.com",
				waveCustomerId: "customer-123",
			},
			lineItems,
			{
				requestId: "request-2",
				userId: "user-1",
				quoteId: 7,
				orderPublicId: "O-ABC123",
				amountCents: 5_185,
			}
		);

		expect(result).toEqual({
			id: "invoice-1",
			status: "SENT",
			viewUrl: "https://wave.test/invoices/1",
		});
		expect(fetchMock).toHaveBeenCalledTimes(1);

		const invoiceBody = getRequestBody(0);
		expect(invoiceBody.query).toContain("invoiceCreate");
		expect(invoiceBody.variables).toEqual({
			input: {
				businessId: "business-123",
				customerId: "customer-123",
				currency: "CAD",
				status: "SENT",
				poNumber: "O-ABC123",
				items: [
					{
						productId: "product-printing",
						description: "Bracket.step",
						unitPrice: "43.39",
						quantity: 1,
						taxes: [{ salesTaxId: "tax-on-hst", amount: "5.64" }],
					},
					{
						productId: "product-shipping",
						description: "",
						unitPrice: "2.50",
						quantity: 1,
						taxes: [{ salesTaxId: "tax-on-hst", amount: "0.32" }],
					},
				],
			},
		});
	});
});
