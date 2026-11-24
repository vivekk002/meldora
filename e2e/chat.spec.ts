import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("chat sends and displays a message", async ({ page }) => {
  await login(page);
  await page.goto("/dashboard/chat");

  // channel list from seed data
  await expect(page.getByText("Channels")).toBeVisible();
  await expect(page.getByRole("button", { name: "# general" })).toBeVisible();

  // send a message
  const input = page.getByPlaceholder("Type a message...");
  await expect(input).toBeVisible();
  await input.fill("Playwright hello");
  await page.getByRole("button", { name: "Send message" }).click();

  // message appears in the thread
  await expect(page.getByText("Playwright hello")).toBeVisible();
});
