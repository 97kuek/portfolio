import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: ".",
  workers: 1,
  reporter: process.env.GITHUB_ACTIONS ? "github" : "list",
  use: {
    baseURL: "https://portfolio.test",
    colorScheme: "light",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    ...(["firefox", "webkit"] as const).map((browserName) => ({
      name: browserName,
      testMatch: "navigation.spec.ts",
      use: { browserName },
    })),
    {
      name: "performance",
      testMatch: "performance.spec.ts",
      use: {
        browserName: "chromium",
        channel: process.env.PLAYWRIGHT_CHANNEL,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      },
    },
  ],
})
