import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("workspace overview renders stats, activity, and members", async ({
  page,
}) => {
  await login(page);
  await expect(page).toHaveURL(/\/dashboard\/workspace/);

  await expect(
    page.getByRole("heading", { name: "Engineering Team" }),
  ).toBeVisible();
  await expect(page.getByText("Recent Activity")).toBeVisible();
  await expect(page.getByText("Team Members")).toBeVisible();
  await expect(page.getByText("Quick Actions")).toBeVisible();

  // members from seed data (emails are unique to the Team Members card)
  await expect(page.getByText("alice@collabspace.com")).toBeVisible();
  await expect(page.getByText("bob@collabspace.com")).toBeVisible();
  await expect(page.getByText("charlie@collabspace.com")).toBeVisible();
});
