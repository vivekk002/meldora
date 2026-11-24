import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("create, edit, and delete a task via the UI", async ({ page }) => {
  await login(page);

  await page.goto("/dashboard/tasks");

  // create
  await page.getByRole("button", { name: "Add Task" }).click();
  await page.getByPlaceholder("Task title").fill("Playwright Task");
  await page.getByPlaceholder("Task description").fill("created by e2e");
  await page.getByRole("button", { name: "Create Task" }).click();
  await expect(page.getByText("Playwright Task")).toBeVisible();

  // open detail dialog and edit
  await page.getByText("Playwright Task").click();
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByPlaceholder("Task title").fill("Playwright Task Edited");
  await page.getByRole("button", { name: "Save", exact: true }).click();

  // dialog returns to view mode with the updated title
  await expect(
    page.getByRole("heading", { name: "Playwright Task Edited" }),
  ).toBeVisible();

  // delete (dialog is still open in view mode)
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Playwright Task Edited")).toHaveCount(0);
});

test("task filters narrow the list by status", async ({ page }) => {
  await login(page);
  await page.goto("/dashboard/tasks");

  await expect(page.getByText("Setup Database Schema")).toBeVisible();
  await expect(page.getByText("Implement Auth Flow")).toBeVisible();

  await page.getByRole("combobox", { name: "Filter by status" }).click();
  await page.getByRole("option", { name: "Completed" }).click();

  await expect(page.getByText("Setup Database Schema")).toBeVisible();
  await expect(page.getByText("Implement Auth Flow")).toHaveCount(0);
});
