import { test, expect } from "@playwright/test";

test("signup as admin auto-creates a workspace", async ({ page }) => {
  const email = `admin_${Date.now()}@test.com`;

  await page.goto("/signup");
  await page.getByPlaceholder("John Doe").fill("Admin User");
  await page.getByPlaceholder("john@example.com").fill(email);
  await page.getByPlaceholder("••••••••").fill("password123");

  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Create a new workspace" }).click();

  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/login/);

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill("password123");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL("**/dashboard/**");

  await expect(
    page.getByRole("heading", { name: "Admin User's Workspace" }),
  ).toBeVisible();
});

test("member signup sees empty state and can create a workspace", async ({
  page,
}) => {
  const email = `member_${Date.now()}@test.com`;

  await page.goto("/signup");
  await page.getByPlaceholder("John Doe").fill("Member User");
  await page.getByPlaceholder("john@example.com").fill(email);
  await page.getByPlaceholder("••••••••").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/login/);

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill("password123");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL("**/dashboard/**");

  await expect(
    page.getByRole("heading", { name: "No workspace yet" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Create Workspace" }).click();
  await page.getByPlaceholder("e.g. Acme Engineering").fill("My New Workspace");
  await page.getByRole("button", { name: "Create", exact: true }).click();

  await page.waitForURL(/\/dashboard\/workspace/);
  await expect(
    page.getByRole("heading", { name: "My New Workspace" }),
  ).toBeVisible();
});
