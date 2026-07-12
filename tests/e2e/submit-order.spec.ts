import path from "node:path";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { createDb } from "$lib/server/db";
import { orders, quotes, user } from "$lib/server/db/schema";
import { getE2ETestEnvironment } from "./helpers/testEnvironment";

const password = "password123";
const modelPath = path.resolve("tests/assets/models/m3Sorter_04_mini_gridfinity.3mf");

async function createQuotedOrderPage(page: Page) {
	await page.goto("/", { waitUntil: "networkidle" });

	await page.waitForLoadState("domcontentloaded");
	await page.waitForLoadState("networkidle");

	const fileInput = page.locator('input[type="file"]');
	await expect(fileInput).toBeAttached();

	await fileInput.setInputFiles(modelPath);
	await page.waitForResponse(
		(response) =>
			response.url().includes("/api/upload") &&
			response.request().method() === "POST" &&
			response.ok(),
		{ timeout: 120_000 }
	);

	await page.waitForURL(/\/quote$/, { timeout: 120_000 });
	await expect(page.getByRole("heading", { name: "Choose your unit" })).toBeVisible();

	await page.getByRole("button", { name: /Millimeters/i }).click();
	await page.getByRole("button", { name: "Continue", exact: true }).click();

	await expect(page.getByRole("heading", { name: "Choose a material" })).toBeVisible();
	await page.getByRole("button", { name: "Continue", exact: true }).click();

	await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
	await page.waitForURL(/\/quotes\/[^/]+$/, { timeout: 180_000 });

	await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
	await expect(page.getByText("Configuration")).toBeVisible();

	const quoteMatch = page.url().match(/\/quotes\/(Q-[A-Z0-9]+)$/);
	expect(quoteMatch).not.toBeNull();

	return {
		quotePublicId: quoteMatch![1],
	};
}

async function mockValidAddressValidation(page: Page) {
	await page.route("**/api/shipping/address-validation", async (route) => {
		await route.fulfill({
			status: 200,
			contentType: "application/json",
			body: JSON.stringify({
				success: true,
				result: {
					analysis: {
						validation_result: {
							value: "valid",
							reasons: [],
						},
					},
					recommended_address: {
						complete_address: "123 Queen St W, Toronto, ON M5H 2M9",
					},
				},
			}),
		});
	});
}

async function mockShippingRates(page: Page) {
	await page.route("**/api/shipping/rates", async (route) => {
		await route.fulfill({
			status: 200,
			contentType: "application/json",
			body: JSON.stringify({
				success: true,
				result: {
					carriersRequested: [],
					shipmentMessages: [],
					rates: [
						{
							objectId: "rate_fast",
							provider: "Canada Post",
							amount: "18.50",
							currency: "CAD",
							amountLocal: "18.50",
							currencyLocal: "CAD",
							servicelevel: {
								name: "Xpresspost",
							},
							estimatedDays: 2,
							arrivesBy: "Tomorrow",
							attributes: [],
						},
						{
							objectId: "rate_cheap",
							provider: "Canada Post",
							amount: "12.25",
							currency: "CAD",
							amountLocal: "12.25",
							currencyLocal: "CAD",
							servicelevel: {
								name: "Expedited Parcel",
							},
							estimatedDays: 4,
							attributes: [],
						},
					],
				},
			}),
		});
	});
}

async function waitForUserByEmail(email: string) {
	const db = createDb(getE2ETestEnvironment().dbUrl);
	const deadline = Date.now() + 15_000;

	while (Date.now() < deadline) {
		const foundUser = await db.query.user.findFirst({
			where: eq(user.email, email),
		});

		if (foundUser) {
			return foundUser;
		}

		await new Promise((resolve) => setTimeout(resolve, 250));
	}

	throw new Error(`Timed out waiting for user ${email}`);
}

async function markUserEmailVerified(email: string) {
	const db = createDb(getE2ETestEnvironment().dbUrl);
	const foundUser = await waitForUserByEmail(email);

	await db
		.update(user)
		.set({
			emailVerified: true,
		})
		.where(eq(user.id, foundUser.id));

	return foundUser;
}

test("user can request a quote and place an order", async ({ page }) => {
	test.slow();

	const email = `e2e-quote-${randomUUID()}@example.test`;
	const { quotePublicId } = await createQuotedOrderPage(page);
	await expect(page.getByRole("button", { name: "Local pickup" })).toBeVisible();

	await page.getByRole("button", { name: "Local pickup" }).click();
	await expect(page.getByText("Pickup location")).toBeVisible();
	await expect(page.getByRole("button", { name: "Submit order" })).toBeVisible();

	await page.getByRole("button", { name: "Submit order" }).click();
	await page.waitForURL(new RegExp(`/register\\?redirect=.*${quotePublicId}`), {
		timeout: 30_000,
	});

	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password").fill(password);
	await page.getByRole("button", { name: "Sign Up" }).click();

	await expect(page.getByText(`A verification link was sent to ${email}.`)).toBeVisible();

	await markUserEmailVerified(email);

	await page.goto(`/login?redirect=${encodeURIComponent(`/quotes/${quotePublicId}`)}`, {
		waitUntil: "networkidle",
	});

	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password").fill(password);
	await page.getByRole("button", { name: "Sign In" }).click();

	await page.waitForURL((url) => !url.pathname.startsWith("/login"), {
		timeout: 180_000,
	});

	if (page.url().includes(`/quotes/${quotePublicId}`)) {
		await page.getByRole("button", { name: "Submit order" }).click();
	}

	await page.waitForURL(/\/orders\/ORD-[A-Z0-9]+$/, { timeout: 180_000 });

	const orderMatch = page.url().match(/\/orders\/(ORD-[A-Z0-9]+)$/);
	expect(orderMatch).not.toBeNull();
	const orderPublicId = orderMatch![1];

	const db = createDb(getE2ETestEnvironment().dbUrl);
	const quoteRecord = await db.query.quotes.findFirst({
		where: eq(quotes.publicId, quotePublicId),
	});
	expect(quoteRecord).toBeDefined();

	const orderRecord = await db.query.orders.findFirst({
		where: eq(orders.quoteId, quoteRecord!.id),
	});
	expect(orderRecord?.publicId).toBe(orderPublicId);
	expect(orderRecord?.fulfillmentMethod).toBe("pickup");

	await expect(page.getByRole("heading", { name: `Order ${orderPublicId}` })).toBeVisible();
	await expect(page.getByText("Configuration")).toBeVisible();
	await expect(page.getByText("This order is marked for local pickup.")).toBeVisible();
});

test("delivery rates only appear after a valid address and unlock order submission", async ({
	page,
}) => {
	test.slow();

	await mockValidAddressValidation(page);
	await mockShippingRates(page);

	await createQuotedOrderPage(page);

	await expect(page.getByRole("button", { name: "Delivery" })).toBeVisible();
	await expect(page.locator(".actions .disabled-link")).toHaveText("Submit order");
	await expect(page.getByText("Select a delivery option")).toHaveCount(0);

	await page.getByLabel("Full name *").fill("Taylor Example");
	await page.getByLabel("Address line 1 *").fill("123 Queen St W");
	await page.getByLabel("City *").fill("Toronto");
	await page.getByLabel("Province *").selectOption("ON");
	await page.getByLabel("Postal code *").fill("123");

	await expect(page.getByText("Enter a valid Canadian postal code.")).toBeVisible();
	await expect(page.getByText("Select a delivery option")).toHaveCount(0);
	await expect(page.locator(".actions .disabled-link")).toHaveText("Submit order");

	const ratesResponsePromise = page.waitForResponse(
		(response) =>
			response.url().includes("/api/shipping/rates") &&
			response.request().method() === "POST" &&
			response.ok(),
		{ timeout: 30_000 }
	);

	await page.getByLabel("Postal code *").fill("M5H 2M9");

	await ratesResponsePromise;

	await expect(page.getByText("Select a delivery option")).toBeVisible();
	await expect(page.locator(".rate-select-card.selected-rate")).toHaveCount(1);
	await expect(page.getByRole("button", { name: "Submit order" })).toBeVisible();
	await expect(page.locator(".actions .disabled-link")).toHaveCount(0);
});

test("incorrect delivery addresses show the validation message and keep submission locked", async ({
	page,
}) => {
	test.slow();

	await page.route("**/api/shipping/address-validation", async (route) => {
		await route.fulfill({
			status: 200,
			contentType: "application/json",
			body: JSON.stringify({
				success: true,
				result: {
					analysis: {
						validation_result: {
							value: "invalid",
							reasons: [
								{
									description: "Address not found.",
								},
							],
						},
					},
					recommended_address: {
						complete_address: "123 Queen St W, Toronto, ON M5H 2M9",
					},
				},
			}),
		});
	});

	await mockShippingRates(page);

	await createQuotedOrderPage(page);

	await expect(page.getByRole("button", { name: "Delivery" })).toBeVisible();
	await expect(page.locator(".actions .disabled-link")).toHaveText("Submit order");

	await page.getByLabel("Full name *").fill("Taylor Example");
	await page.getByLabel("Address line 1 *").fill("123 Quen St W");
	await page.getByLabel("City *").fill("Toronto");
	await page.getByLabel("Province *").selectOption("ON");
	await page.getByLabel("Postal code *").fill("M5H 2M9");

	await expect(
		page.getByText("Address not found. Try: 123 Queen St W, Toronto, ON M5H 2M9.")
	).toBeVisible();
	await expect(page.getByText("Select a delivery option")).toHaveCount(0);
	await expect(page.locator(".rate-select-card")).toHaveCount(0);
	await expect(page.locator(".actions .disabled-link")).toHaveText("Submit order");
	await expect(page.getByRole("button", { name: "Submit order" })).toHaveCount(0);
});
