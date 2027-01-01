import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3200",
    trace: "off",
  },
  projects: [
    { name: "pixel-light", use: { ...devices["Pixel 7"], colorScheme: "light" } },
  ],
  webServer: {
    command: "node scripts/serve.mjs out",
    url: "http://localhost:3200",
    reuseExistingServer: true,
  },
});
