import { defineConfig } from "vitest/config";

export default defineConfig({
  root: new URL(".", import.meta.url).pathname,
  test: {
    include: ["scripts/**/*.test.ts"],
    passWithNoTests: true,
    testTimeout: 60_000,
  },
});
