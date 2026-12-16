import { defineConfig, devices } from "@playwright/test";

// Each example app runs on its own port and has its own browser tests.
const apps = [
  { name: "slides", port: 4174 },
  { name: "flow", port: 4173 },
  { name: "intake", port: 4175 },
];

const browsers = [
  { name: "chromium", use: devices["Desktop Chrome"] },
  { name: "mobile", use: { ...devices["Pixel 7"] } },
];

export default defineConfig({
  use: { trace: "retain-on-failure" },
  projects: apps.flatMap((app) =>
    browsers.map((browser) => ({
      name: `${app.name}-${browser.name}`,
      testDir: `./e2e/${app.name}`,
      use: { ...browser.use, baseURL: `http://127.0.0.1:${String(app.port)}` },
    })),
  ),
  webServer: apps.map((app) => ({
    command: `npm run dev --workspace examples/${app.name} -- --port ${String(app.port)} --strictPort`,
    url: `http://127.0.0.1:${String(app.port)}`,
    reuseExistingServer: false,
  })),
});
