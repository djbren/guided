import { defineConfig, devices } from "@playwright/test";

// The playground serves every page the browser tests use. It is built for them,
// with Vue's warnings on, so they run beside an open development server.
const url = "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "./e2e",
  // One retry on CI only, where a cold browser can time out; locally a failure
  // always shows.
  retries: process.env["CI"] ? 1 : 0,
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  webServer: {
    command:
      "pnpm --dir examples/playground run serve:test --port 4173 --strictPort",
    url,
    reuseExistingServer: false,
  },
});
