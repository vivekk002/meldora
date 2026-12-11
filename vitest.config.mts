import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
    environment: "node",
  },
  resolve: {
    alias: {
      "@": path.resolve(process.cwd()),
    },
  },
});
