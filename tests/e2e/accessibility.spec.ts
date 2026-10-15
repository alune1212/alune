import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const coreRoutes = [
  "/",
  "/studio/",
  "/journal/",
  "/about/",
  "/now/",
  "/topics/",
] as const;

test("core pages have no WCAG A/AA axe violations or horizontal overflow in either theme", async ({
  page,
}) => {
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });

    for (const route of coreRoutes) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();

      expect(
        results.violations,
        `${route} (${theme}) has axe violations: ${results.violations
          .map(({ id, help }) => `${id} (${help})`)
          .join(", ")}`,
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        `${route} (${theme}) should not overflow horizontally`,
      ).toBe(true);
    }
  }
});
