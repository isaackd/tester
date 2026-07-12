import { expect, test } from "@playwright/test";
import {
	attachReusableInvoiceToOrder,
	getOrderRevisionState,
	insertCustomerRevisionForOrder,
	seedAdminManualReviewScenario,
	waitForOrderRevisionSlice,
} from "./helpers/orderSeeds";

// test("admin can approve the latest customer revision after multiple manual review cycles", async ({
// 	page,
// }) => {
// 	const scenario = await seedAdminManualReviewScenario();

// 	await page.goto("/login", { waitUntil: "networkidle" });
// 	await page.getByLabel("Email").fill(scenario.admin.email);
// 	await page.getByLabel("Password").fill(scenario.admin.password);
// 	await page.getByRole("button", { name: "Sign In" }).click();

// 	await page.waitForURL("/", { timeout: 120_000 });

// 	await page.goto(`/admin/orders/${scenario.order.publicId}`, { waitUntil: "networkidle" });
// 	await expect(
// 		page.getByRole("heading", { name: `Order ${scenario.order.publicId}` })
// 	).toBeVisible();

// 	const statusBadge = page.locator(".header-main .status-badge");
// 	const requestChangesButton = page.getByRole("button", { name: "Request Changes" });
// 	const approveReviewButton = page.getByRole("button", { name: "Approve Review" });
// 	const revisionHistoryCard = page.locator(".revision-history-card");
// 	const modelCard = page.locator(".viewer-card");

// 	await expect(statusBadge).toHaveAttribute("data-status", "pending_review");
// 	await expect(approveReviewButton).toBeEnabled();
// 	await expect(requestChangesButton).toBeEnabled();

// 	const sendChangeRequest = async (message: string) => {
// 		await requestChangesButton.click();
// 		await page.getByLabel("Message to Customer").fill(message);
// 		await page.getByRole("button", { name: "Send Change Request" }).click();
// 	};

// 	await sendChangeRequest("Please thicken the mounting tab and export the revised model.");
// 	await expect(statusBadge).toHaveAttribute("data-status", "changes_requested");
// 	await expect(
// 		page.getByText("Please thicken the mounting tab and export the revised model.")
// 	).toBeVisible();
// 	const originalRevisionState = await getOrderRevisionState(scenario.order.publicId);

// 	const revisionOne = await insertCustomerRevisionForOrder({
// 		orderPublicId: scenario.order.publicId,
// 		customerUserId: scenario.customerUserId,
// 		message: "Updated the mounting tab and exported a revised file.",
// 		fixtureName: "teddy.obj",
// 	});
// 	const pendingRevisionState = await getOrderRevisionState(scenario.order.publicId);
// 	expect(pendingRevisionState.status).toBe("changes_requested");
// 	expect(pendingRevisionState.currentRevisionId).toBe(originalRevisionState.currentRevisionId);
// 	await waitForOrderRevisionSlice({
// 		orderPublicId: scenario.order.publicId,
// 		modelId: revisionOne.modelId,
// 		status: "completed",
// 	});

// 	await page.reload();

// 	await expect(statusBadge).toHaveAttribute("data-status", "pending_review");
// 	await expect(modelCard).toContainText(revisionOne.fileName);

// 	await sendChangeRequest("One more pass: smooth the front edge and resend the model.");
// 	await expect(statusBadge).toHaveAttribute("data-status", "changes_requested");
// 	await expect(
// 		page.getByText("One more pass: smooth the front edge and resend the model.")
// 	).toBeVisible();
// 	const firstApprovedRevisionState = await getOrderRevisionState(scenario.order.publicId);

// 	const revisionTwo = await insertCustomerRevisionForOrder({
// 		orderPublicId: scenario.order.publicId,
// 		customerUserId: scenario.customerUserId,
// 		message: "Smoothed the front edge and exported the final revision.",
// 		fixtureName: "m3Sorter_04_mini_gridfinity.3mf",
// 	});
// 	const secondPendingRevisionState = await getOrderRevisionState(scenario.order.publicId);
// 	expect(secondPendingRevisionState.status).toBe("changes_requested");
// 	expect(secondPendingRevisionState.currentRevisionId).toBe(
// 		firstApprovedRevisionState.currentRevisionId
// 	);
// 	await waitForOrderRevisionSlice({
// 		orderPublicId: scenario.order.publicId,
// 		modelId: revisionTwo.modelId,
// 		status: "completed",
// 	});

// 	await page.reload();

// 	await expect(statusBadge).toHaveAttribute("data-status", "pending_review");
// 	await expect(modelCard).toContainText(revisionTwo.fileName);

// 	await revisionHistoryCard.getByRole("heading", { name: "Revision History" }).click();
// 	await expect(revisionHistoryCard.locator(".modal-revision-list")).toContainText(
// 		"rounded_cube.obj"
// 	);
// 	await expect(revisionHistoryCard.locator(".modal-revision-list")).toContainText(
// 		revisionOne.fileName
// 	);
// 	await expect(revisionHistoryCard.locator(".modal-revision-list")).toContainText(
// 		revisionTwo.fileName
// 	);

// 	await attachReusableInvoiceToOrder({
// 		orderPublicId: scenario.order.publicId,
// 		pricedByUserId: scenario.adminUserId,
// 		totalCents: 14900,
// 	});

// 	await approveReviewButton.click();
// 	const approveDialog = page.getByRole("dialog");
// 	await approveDialog.getByLabel("Print Price").fill("149.00");
// 	await approveDialog.getByRole("button", { name: "Approve Review" }).click();

// 	await page.reload({ waitUntil: "networkidle" });

// 	await expect(statusBadge).toHaveAttribute("data-status", "pending");
// 	await expect(page.getByRole("button", { name: "Mark as Printed" })).toBeEnabled();
// 	await expect(page.getByRole("button", { name: "Ready for Pickup" })).toBeDisabled();
// 	await expect(page.getByRole("button", { name: "Complete & Archive" })).toBeDisabled();

// 	await revisionHistoryCard.getByRole("heading", { name: "Revision History" }).click();
// 	const revisionHistory = revisionHistoryCard.locator(".modal-revision-list .revision-row");
// 	await expect(revisionHistory).toHaveCount(3);
// 	await expect(revisionHistory.nth(2)).toContainText(revisionTwo.fileName);
// 	await expect(revisionHistory.nth(2).getByText("Current")).toBeVisible();
// 	await expect(revisionHistory.nth(2).getByText("Approved")).toBeVisible();

// 	const revisionState = await getOrderRevisionState(scenario.order.publicId);
// 	expect(revisionState.status).toBe("pending");
// 	expect(revisionState.revisions).toHaveLength(3);
// 	expect(revisionState.revisions.map((revision) => revision.fileName)).toEqual([
// 		"rounded_cube.obj",
// 		revisionOne.fileName,
// 		revisionTwo.fileName,
// 	]);
// 	const latestRevisionId = revisionState.revisions.at(-1)?.id;
// 	expect(latestRevisionId).toBeDefined();
// 	expect(revisionState.currentRevisionId).toBe(latestRevisionId);
// 	expect(revisionState.approvedRevisionId).toBe(latestRevisionId);
// });

test("failed customer revision slicing keeps the previous revision active for admin review", async ({
	page,
}) => {
	const scenario = await seedAdminManualReviewScenario();

	await page.goto("/login", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(scenario.admin.email);
	await page.getByLabel("Password").fill(scenario.admin.password);
	await page.getByRole("button", { name: "Sign In" }).click();

	await page.waitForURL("/", { waitUntil: "networkidle" });

	await page.goto(`/admin/orders/${scenario.order.publicId}`, { waitUntil: "networkidle" });
	await expect(
		page.getByRole("heading", { name: `Order ${scenario.order.publicId}` })
	).toBeVisible();

	const statusBadge = page.locator(".header-main .status-badge");
	const requestChangesButton = page.getByRole("button", { name: "Request Changes" });
	const revisionHistoryCard = page.locator(".revision-history-card");
	const timelineCard = page.locator(".timeline-card");
	const modelCard = page.locator(".viewer-card");

	await requestChangesButton.click();
	await page
		.getByLabel("Message to Customer")
		.fill("Please resend this as a supported export format.");
	await page.getByRole("button", { name: "Send Change Request" }).click();

	await expect(statusBadge).toHaveAttribute("data-status", "changes_requested");
	const originalRevisionState = await getOrderRevisionState(scenario.order.publicId);

	const failedRevision = await insertCustomerRevisionForOrder({
		orderPublicId: scenario.order.publicId,
		customerUserId: scenario.customerUserId,
		message: "Exported from SolidWorks again for review.",
		fixtureName: "stamp.sldprt",
		allowUnsupportedFixture: true,
	});

	const pendingRevisionState = await getOrderRevisionState(scenario.order.publicId);
	expect(pendingRevisionState.status).toBe("changes_requested");
	expect(pendingRevisionState.currentRevisionId).toBe(originalRevisionState.currentRevisionId);
	expect(pendingRevisionState.revisions).toHaveLength(1);

	await waitForOrderRevisionSlice({
		orderPublicId: scenario.order.publicId,
		modelId: failedRevision.modelId,
		status: "failed",
	});

	await page.reload({ waitUntil: "networkidle" });

	await expect(statusBadge).toHaveAttribute("data-status", "changes_requested");
	await expect(modelCard).toContainText("rounded_cube.obj");
	await timelineCard.getByRole("heading", { name: "Activity Timeline" }).click();
	await expect(timelineCard).toContainText("Automatic slicing failed for a customer revision");

	await revisionHistoryCard.getByRole("heading", { name: "Revision History" }).click();
	const revisionHistory = revisionHistoryCard.locator(".modal-revision-list .revision-row");
	await expect(revisionHistory).toHaveCount(1);
	await expect(revisionHistory.nth(0)).toContainText("rounded_cube.obj");

	const finalRevisionState = await getOrderRevisionState(scenario.order.publicId);
	expect(finalRevisionState.status).toBe("changes_requested");
	expect(finalRevisionState.currentRevisionId).toBe(originalRevisionState.currentRevisionId);
	expect(finalRevisionState.revisions).toHaveLength(1);
});
