import { expect, test } from "@playwright/test";
import { seedAdminDashboardPaginationScenario } from "./helpers/orderSeeds";

test("admin dashboard paginates active and archived orders", async ({ page }) => {
	const scenario = await seedAdminDashboardPaginationScenario({
		paymentPendingCount: 20,
		paidCount: 20,
		archivedCount: 20,
	});

	await page.goto("/login", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(scenario.admin.email);
	await page.getByLabel("Password").fill(scenario.admin.password);
	await page.getByRole("button", { name: "Sign In" }).click();

	await page.waitForURL("/", { waitUntil: "networkidle" });
	await page.goto("/admin", { waitUntil: "networkidle" });

	const rows = page.locator("tbody tr");
	const orderIds = page.locator("tbody tr td.id-column");
	const previousButton = page.getByRole("button", { name: "Previous" });
	const nextButton = page.getByRole("button", { name: "Next" });
	const expectedPaidPageOne = scenario.paidOrders
		.slice(-10)
		.reverse()
		.map((order) => order.publicId);
	const expectedPaidPageTwo = scenario.paidOrders
		.slice(-20, -10)
		.reverse()
		.map((order) => order.publicId);
	const expectedArchivedPageOne = scenario.archivedOrders
		.slice(-10)
		.reverse()
		.map((order) => order.publicId);
	const expectedArchivedPageTwo = scenario.archivedOrders
		.slice(-20, -10)
		.reverse()
		.map((order) => order.publicId);

	await expect(page.getByText(/Showing 1-10 of \d+ orders/)).toBeVisible();
	await expect(rows).toHaveCount(10);
	await expect(orderIds).toHaveText(expectedPaidPageOne);
	await expect(previousButton).toBeDisabled();
	await expect(nextButton).toBeEnabled();

	await nextButton.click();

	await expect(page.getByText(/Showing 11-20 of \d+ orders/)).toBeVisible();
	await expect(page.getByText(/Page 2 of \d+/)).toBeVisible();
	await expect(rows).toHaveCount(10);
	await expect(orderIds).toHaveText(expectedPaidPageTwo);
	await expect(previousButton).toBeEnabled();

	await page.getByRole("button", { name: /Payment Pending/ }).click();

	await expect(page.getByText(/Showing 1-10 of \d+ orders/)).toBeVisible();
	await expect(rows).toHaveCount(10);
	await expect(orderIds).toHaveText(
		scenario.paymentPendingOrders
			.slice(-10)
			.reverse()
			.map((order) => order.publicId)
	);
	await expect(previousButton).toBeDisabled();
	await expect(nextButton).toBeEnabled();

	await nextButton.click();

	await expect(page.getByText(/Showing 11-20 of \d+ orders/)).toBeVisible();
	await expect(page.getByText(/Page 2 of \d+/)).toBeVisible();
	await expect(rows).toHaveCount(10);
	await expect(orderIds).toHaveText(
		scenario.paymentPendingOrders
			.slice(-20, -10)
			.reverse()
			.map((order) => order.publicId)
	);
	await expect(previousButton).toBeEnabled();

	await page.getByRole("button", { name: /Archived/ }).click();

	await expect(page.getByText(/Showing 1-10 of \d+ orders/)).toBeVisible();
	await expect(rows).toHaveCount(10);
	await expect(orderIds).toHaveText(expectedArchivedPageOne);
	await expect(previousButton).toBeDisabled();
	await expect(nextButton).toBeEnabled();

	await nextButton.click();

	await expect(page.getByText(/Showing 11-20 of \d+ orders/)).toBeVisible();
	await expect(page.getByText(/Page 2 of \d+/)).toBeVisible();
	await expect(rows).toHaveCount(10);
	await expect(orderIds).toHaveText(expectedArchivedPageTwo);
});
