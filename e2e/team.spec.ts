import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("team page lists members and creates an invitation", async ({ page }) => {
  await login(page);
  await page.goto("/dashboard/team");

  // member directory
  await expect(page.getByText("Members (3)")).toBeVisible();
  await expect(page.getByText("Alice Admin")).toBeVisible();
  await expect(page.getByText("Bob Builder")).toBeVisible();
  await expect(page.getByText("Charlie Checker")).toBeVisible();

  // invite a member
  await page.getByRole("button", { name: "Invite Member" }).click();
  await page.getByPlaceholder("colleague@example.com").fill(
    "invitee@example.com",
  );
  await page.getByRole("button", { name: "Create Invite" }).click();

  // invite link is shown
  const linkInput = page.locator('input[readonly]');
  await expect(linkInput).toHaveValue(/\/invite\//);

  await page.getByRole("button", { name: "Done" }).click();
});
