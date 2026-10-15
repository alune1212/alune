import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pageRoutes = [
  "/",
  "/studio/",
  "/studio/page/2/",
  "/journal/",
  "/journal/page/2/",
  "/about/",
  "/now/",
  "/topics/",
  "/topics/shared-topic/",
  "/topics/long-title-topic/",
  "/studio/nested/anchor/",
  "/studio/long-title/",
  "/journal/notes/anchor/",
] as const;

test("populated build generates every public content route", async ({
  page,
}) => {
  for (const route of pageRoutes) {
    const response = await page.goto(route);
    expect(response?.ok(), `${route} should succeed`).toBeTruthy();
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://fixture.alune.dev${route}`,
    );
  }
});

test("nested entries preserve relations, topics, metadata, and prose styles", async ({
  page,
}) => {
  await page.goto("/studio/nested/anchor/");
  await expect(
    page.getByRole("link", { name: "Fixture Journal Anchor" }),
  ).toHaveAttribute("href", "/journal/notes/anchor/");
  await expect(
    page.getByRole("link", { name: /Shared Topic/i }).first(),
  ).toHaveAttribute("href", "/topics/shared-topic/");
  expect(
    await page.locator('script[type="application/ld+json"]').textContent(),
  ).toContain("Fixture Studio Anchor");

  await page.goto("/journal/");
  await expect(page.locator('img[alt="Abstract fixture cover"]')).toBeVisible();

  await page.goto("/journal/notes/anchor/");
  await expect(
    page.getByRole("link", { name: "Fixture Studio Anchor" }),
  ).toHaveAttribute("href", "/studio/nested/anchor/");
  expect(
    await page.locator('script[type="application/ld+json"]').textContent(),
  ).toContain("Fixture Journal Anchor");
  expect(
    await page
      .locator(".prose ul")
      .first()
      .evaluate((node) => getComputedStyle(node).listStyleType),
  ).not.toBe("none");
  expect(
    await page
      .locator(".prose ol")
      .evaluate((node) => getComputedStyle(node).listStyleType),
  ).not.toBe("none");
  expect(
    await page
      .locator(".prose a")
      .evaluate((node) => getComputedStyle(node).textDecorationLine),
  ).toContain("underline");
});

test("draft content is absent from lists, topics, feed, and generated routes", async ({
  page,
  request,
}) => {
  for (const route of ["/", "/journal/", "/topics/shared-topic/"]) {
    await page.goto(route);
    await expect(page.getByText("Fixture Draft Secret")).toHaveCount(0);
  }
  expect((await request.get("/journal/draft-note/")).status()).toBe(404);
  const feed = await (await request.get("/rss.xml")).text();
  expect(feed).toContain("Fixture Journal Anchor");
  expect(feed).toContain("https://fixture.alune.dev/journal/notes/anchor/");
  expect(feed).not.toContain("Fixture Draft Secret");
});

test("populated content routes have no axe violations or horizontal overflow in either theme", async ({
  page,
}) => {
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });

    for (const route of [
      "/studio/nested/anchor/",
      "/studio/long-title/",
      "/journal/notes/anchor/",
      "/topics/shared-topic/",
    ]) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      expect(
        results.violations,
        `${route} (${theme}): ${results.violations
          .map(({ id }) => id)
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

test("narrow screens keep long Chinese titles, code, and tables within the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });

  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/studio/long-title/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    const title = page.locator("main h1");
    await expect(title).toHaveText(
      "这个标题故意写得很长，用来确认中文作品标题在窄屏中能够连续换行且不出现横向溢出的展示样例",
    );
    const titleOverflow = await title.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(titleOverflow.scrollHeight).toBeLessThanOrEqual(
      titleOverflow.clientHeight,
    );
    expect(titleOverflow.scrollWidth).toBeLessThanOrEqual(
      titleOverflow.clientWidth,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    await page.goto("/journal/notes/anchor/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

    const code = page.locator(".prose pre");
    await expect(code).toBeVisible();
    const codeOverflow = await code.evaluate((element) => ({
      overflowX: getComputedStyle(element).overflowX,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(codeOverflow.overflowX).toMatch(/auto|scroll/);
    expect(codeOverflow.scrollWidth).toBeGreaterThan(codeOverflow.clientWidth);

    const table = page.locator(".prose table");
    await expect(table).toBeVisible();
    await expect(table).toHaveAttribute("tabindex", "0");
    const tableOverflow = await table.evaluate((element) => ({
      overflowX: getComputedStyle(element).overflowX,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(tableOverflow.overflowX).toMatch(/auto|scroll/);
    expect(tableOverflow.scrollWidth).toBeGreaterThan(
      tableOverflow.clientWidth,
    );
    await table.focus();
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(() => table.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});
