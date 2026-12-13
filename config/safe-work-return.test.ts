import { describe, expect, it } from "vitest";
import { safeSharedWorkPath } from "@/lib/safe-work-return";

describe("shared work return path", () => {
  it.each(["/dashboard/tasks?task=abc_1", "/dashboard/decisions?decision=dec-1", "/dashboard/documents/doc_1?edit=1"])("accepts a local work link: %s", (path) => expect(safeSharedWorkPath(path)).toBe(path));
  it.each(["https://evil.example/dashboard/tasks?task=1", "//evil.example/x", "/\\evil.example", "/dashboard/tasks?new=1", "/dashboard/documents/../account", "/dashboard/tasks?task=", "/dashboard/tasks?task=a%0Ab"]) ("rejects an unsafe or non-work path: %s", (path) => expect(safeSharedWorkPath(path)).toBeNull());
});
