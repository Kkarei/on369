// @ts-check
const { defineConfig } = require("@playwright/test");

const PORT = 4173;

module.exports = defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  // status-count.spec.js tests a status line that was replaced by a toast; the deploy workflow skips it until it is rewritten or deleted.
  testIgnore: process.env.ON369_SKIP_STALE ? ["**/status-count.spec.js"] : [],
  timeout: 60_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      args: ["--no-sandbox"],
      // Lets you point the tests at a browser you already have: ON369_CHROMIUM=/path/to/chrome npm test
      ...(process.env.ON369_CHROMIUM ? { executablePath: process.env.ON369_CHROMIUM } : {}),
    },
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: "node tests/serve.js",
    url: `http://localhost:${PORT}/index.html`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(PORT), ON369_ROOT: process.env.ON369_ROOT || "" },
  },
});
