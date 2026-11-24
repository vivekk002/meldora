import { Page } from "@playwright/test";

export async function login(
  page: Page,
  email = "alice@collabspace.com",
  password = "password123",
) {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL("**/dashboard/**", { timeout: 15_000 });
}
