import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("create, edit, and delete a document via the UI", async ({ page }) => {
  await login(page);

  await page.goto("/dashboard/documents");
  await page.getByRole("button", { name: "New Document" }).click();
  await page.getByPlaceholder("Document title").fill("Playwright Doc");
  await page.getByRole("button", { name: "Create", exact: true }).click();

  // should navigate to the editor page
  await page.waitForURL(/\/dashboard\/documents\/[^/]+/, { timeout: 15_000 });

  // Tiptap editor mounts client-side
  const editor = page.locator(".ProseMirror");
  await expect(editor).toBeVisible({ timeout: 15_000 });
  await editor.click();
  await page.keyboard.type("Hello from Playwright");

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeEnabled();

  // go back to the list and verify the document is present
  await page.getByRole("link", { name: "Back to documents" }).click();
  await expect(page).toHaveURL(/\/dashboard\/documents$/);
  await expect(page.getByText("Playwright Doc")).toBeVisible();

  // delete it
  const card = page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByText("Playwright Doc") });
  await card.getByRole("button", { name: "Delete document" }).click();
  await expect(page.getByText("Playwright Doc")).toHaveCount(0);
});
