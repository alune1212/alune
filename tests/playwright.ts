import { defineConfig, devices } from "@playwright/test";

export function siteTests(testDir: string, url: URL, command: string) {
  return defineConfig({
    testDir,
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: process.env.CI
      ? [["html", { open: "never" }], ["github"]]
      : "list",
    use: {
      baseURL: url.origin,
      trace: "on-first-retry",
      screenshot: "only-on-failure",
    },
    projects: [
      { name: "desktop-chromium", use: devices["Desktop Chrome"] },
      { name: "mobile-chromium", use: devices["Pixel 7"] },
    ],
    webServer: {
      command,
      url: url.origin,
      // 两套测试分别核验真实静态构建，复用已有开发服务会掩盖构建错误。
      reuseExistingServer: false,
      env: { ASTRO_TELEMETRY_DISABLED: "1" },
      timeout: 120_000,
    },
  });
}
