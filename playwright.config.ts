import { defineConfig, devices } from "@playwright/test";

const apiReady = process.env.HABITARE_E2E_SKIP_WEBSERVER === "1";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: {
    timeout: 20_000,
  },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "e2e-report" }],
    ["json", { outputFile: "e2e-results/playwright-results.json" }],
    [
      "allure-playwright",
      {
        resultsDir: "allure-results",
        detail: true,
        suiteTitle: true,
        environmentInfo: {
          app: "Habitare",
          framework: "Playwright",
        },
      },
    ],
  ],
  outputDir: "e2e-results",
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    locale: "es-DO",
  },
  webServer: apiReady
    ? undefined
    : {
        command: "pnpm dev:all",
        url: "http://127.0.0.1:8787/health",
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
  projects: [
    {
      name: "chromium-web",
      testMatch: /web\/.*\.e2e\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: "http://localhost:5173",
      },
    },
    {
      name: "electron-packaged",
      testMatch: /packaged-app\.e2e\.ts/,
    },
  ],
});
