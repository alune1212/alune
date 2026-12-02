import { defineConfig, devices } from "@playwright/test";

export function e2ePort(offset: 0 | 1): number {
  const input = process.env.ALUNE_E2E_PORT ?? "4321";
  const first = Number(input);
  if (!/^\d+$/u.test(input) || first < 1 || first > 65534) {
    throw new RangeError("ALUNE_E2E_PORT 必须是 1 到 65534 之间的十进制整数");
  }
  return first + offset;
}

export function siteTests(testDir: string, port: number, command: string) {
  const baseURL = `http://127.0.0.1:${port}`;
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
      baseURL,
      trace: "on-first-retry",
      screenshot: "only-on-failure",
    },
    projects: [
      { name: "desktop-chromium", use: devices["Desktop Chrome"] },
      { name: "mobile-chromium", use: devices["Pixel 7"] },
    ],
    webServer: {
      command,
      url: baseURL,
      // 两套测试分别核验真实静态构建，复用已有开发服务会掩盖构建错误。
      reuseExistingServer: false,
      env: { ASTRO_TELEMETRY_DISABLED: "1" },
      timeout: 120_000,
    },
  });
}
