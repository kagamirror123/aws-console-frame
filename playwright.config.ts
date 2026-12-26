import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  outputDir: ".output/e2e",
  fullyParallel: true,
  timeout: 15_000,
  reporter: "list",
});
