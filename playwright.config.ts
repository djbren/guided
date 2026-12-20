import { defineConfig, devices } from "@playwright/test";

// The playground serves every page the browser tests use.
const url = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: {
    command: "pnpm run dev --port 4173 --strictPort",
    url,
    reuseExistingServer: false,
  },
});
