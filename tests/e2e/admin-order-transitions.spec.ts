import { expect, test } from "@playwright/test";
import { seedAdminOrderTransitionScenario } from "./helpers/orderSeeds";

test("admin order workflow only allows adjacent production transitions", async ({ page }) => {
	const scenario = await seedAdminOrderTransitionScenario();

	await page.goto("/login", { waitUntil: "networkidle" });

	await page.getByLabel("Email").fill(scenario.admin.email);
	await page.getByLabel("Password").fill(scenario.admin.password);
	await page.getByRole("button", { name: "Sign In" }).click();

	await page.waitForURL("/", { timeout: 120_000 });

	await page.goto(`/admin/orders/${scenario.orders.pending.publicId}`);
	await expect(page.getByRole("heading", { name: /Order / })).toBeVisible();

	const statusBadge = page.locator(".header-main .status-badge");
	const printedButton = page.getByRole("button", { name: "Mark as Printed" });
	const pickupButton = page.getByRole("button", {
		name: /^(Ready for Pickup|Mark as Shipped)$/,
	});
	const completeButton = page.getByRole("button", { name: "Complete & Archive" });

	await expect(statusBadge).toHaveAttribute("data-status", "pending");
	await expect(printedButton).toBeEnabled();
	await expect(pickupButton).toBeDisabled();
	await expect(completeButton).toBeDisabled();

	await printedButton.click();
	await expect(statusBadge).toHaveAttribute("data-status", "printed");
	await expect(printedButton).toBeDisabled();
	await expect(pickupButton).toBeEnabled();
	await expect(completeButton).toBeDisabled();

	await pickupButton.click();
	await expect(statusBadge).toHaveAttribute("data-status", "pickup");
	await expect(pickupButton).toBeDisabled();
	await expect(completeButton).toBeEnabled();

	await completeButton.click();
	await page.getByRole("dialog").getByRole("button", { name: "Complete & Archive" }).click();
	await expect(statusBadge).toHaveAttribute("data-status", "complete");
	await expect(completeButton).toBeDisabled();
});
