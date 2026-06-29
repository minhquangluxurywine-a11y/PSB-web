import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const defaultBaseURL = "http://127.0.0.1:4321";
const baseURL = process.env.BETTER_AUTH_URL ?? defaultBaseURL;
const serverUrl = new URL(baseURL);
const serverHost = serverUrl.hostname;
const serverPort = serverUrl.port || "4321";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: {
    command: `npm run dev -- --host ${serverHost} --port ${serverPort}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
