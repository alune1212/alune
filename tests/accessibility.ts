import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

export async function expectPageFitsViewport(page: Page, context = page.url()) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    `${context} 出现页面级横向溢出`,
  ).toBe(true);
}

export async function expectAccessiblePage(page: Page, context = page.url()) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(
    violations,
    `${context} 的无障碍问题：${violations.map(({ id, help }) => `${id}（${help}）`).join("、")}`,
  ).toEqual([]);
  await expectPageFitsViewport(page, context);
}

export async function expectAccessibleRoutes(
  page: Page,
  routes: readonly string[],
) {
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expectAccessiblePage(page, `${route}（${theme}）`);
    }
  }
}
