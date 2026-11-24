import { test, expect } from "@playwright/test";

test("unauthenticated user is redirected to login", async ({ page }) => {
  await page.goto("/dashboard/workspace");
  await expect(page).toHaveURL(/\/login/);
});

test("login form signs in and redirects to workspace", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill("alice@collabspace.com");
  await page.locator('input[type="password"]').fill("password123");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/workspace/, { timeout: 15_000 });
});

test("login with wrong password shows an error", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill("alice@collabspace.com");
  await page.locator('input[type="password"]').fill("wrongpassword");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();
});

test("logout returns to login page", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill("alice@collabspace.com");
  await page.locator('input[type="password"]').fill("password123");
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL("**/dashboard/**");

  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL(/\/login/);
});
