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

test("studio and journal listings show exact results and working pagination", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });

  const listings = [
    {
      section: "studio",
      label: "作品",
      firstPage: [
        "nested/anchor",
        "long-title",
        "filler-1",
        "filler-2",
        "filler-3",
        "filler-4",
        "filler-5",
        "filler-6",
      ],
      secondPage: ["filler-7", "filler-8"],
      secondPageCount: 2,
    },
    {
      section: "journal",
      label: "文章",
      firstPage: [
        "notes/anchor",
        "filler-8",
        "filler-7",
        "filler-6",
        "filler-5",
        "filler-4",
        "filler-3",
        "filler-2",
      ],
      secondPage: ["filler-1"],
      secondPageCount: 1,
    },
  ] as const;

  for (const listing of listings) {
    const homeRoute = `/${listing.section}/`;
    const nextRoute = `/${listing.section}/page/2/`;
    const pagination = page.getByRole("navigation", {
      name: `${listing.label}分页`,
    });
    const cards = page.locator(".entry-list .entry-preview");
    const entryIds = () =>
      cards.evaluateAll((entries) =>
        entries.map((entry) => entry.getAttribute("data-entry-id")),
      );

    await page.goto(homeRoute);
    await expect(cards).toHaveCount(8);
    expect(await entryIds()).toEqual(listing.firstPage);
    await expect(pagination.locator("p")).toContainText("1 / 2");
    await expect(pagination.getByRole("link", { name: "上一页" })).toHaveCount(
      0,
    );
    await expect(
      pagination.getByRole("link", { name: "下一页" }),
    ).toHaveAttribute("href", nextRoute);

    if (listing.section === "studio") {
      await expect(page.locator(".entry-preview__media")).toHaveCount(0);
      const studioCard = page.locator(
        '.entry-preview[data-entry-id="nested/anchor"]',
      );
      await expect(studioCard.locator("h3 a")).toHaveText(
        "Fixture Studio Anchor",
      );
      await expect(studioCard.locator("h3 a")).toHaveAttribute(
        "href",
        "/studio/nested/anchor/",
      );
      await expect(studioCard.locator(".entry-preview__summary")).toHaveText(
        "A nested Studio entry used by the isolated content tests.",
      );
      await expect(studioCard.locator(".entry-preview__meta")).toContainText(
        "进行中",
      );
      await expect(studioCard.locator("time")).toHaveAttribute(
        "datetime",
        "2026-08-06",
      );
    } else {
      const journalCard = page.locator(
        '.entry-preview[data-entry-id="notes/anchor"]',
      );
      await expect(journalCard.locator("img")).toBeVisible();
      await expect(journalCard.locator("img")).toHaveAttribute(
        "alt",
        "Abstract fixture cover",
      );
      await expect(
        journalCard.getByRole("link", { name: "Fixture Journal Anchor" }),
      ).toHaveAttribute("href", "/journal/notes/anchor/");
      await expect(journalCard.locator(".entry-preview__summary")).toHaveText(
        "A nested Journal entry with representative long-form content.",
      );
      await expect(journalCard.locator("time")).toHaveAttribute(
        "datetime",
        "2026-08-05",
      );
      await expect(
        journalCard.locator(
          '.entry-preview__topics [data-topic="shared-topic"]',
        ),
      ).toHaveAttribute("href", "/topics/shared-topic/");
      await expect(
        journalCard.getByRole("link", { name: "阅读文章" }),
      ).toHaveAttribute("href", "/journal/notes/anchor/");
      expect(
        await journalCard.evaluate((card) => {
          const media = card
            .querySelector(".entry-preview__media")!
            .getBoundingClientRect();
          const body = card
            .querySelector(".entry-preview__body")!
            .getBoundingClientRect();
          return media.bottom <= body.top;
        }),
      ).toBe(true);
    }

    const firstPageTops = await cards.evaluateAll((entries) =>
      entries.map((entry) => entry.getBoundingClientRect().top),
    );
    expect(
      firstPageTops.every(
        (top, index) => index === 0 || firstPageTops[index - 1]! < top,
      ),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    await pagination.getByRole("link", { name: "下一页" }).click();
    await expect(page).toHaveURL(new RegExp(`${nextRoute}$`));
    await expect(cards).toHaveCount(listing.secondPageCount);
    expect(await entryIds()).toEqual(listing.secondPage);
    await expect(pagination.locator("p")).toContainText("2 / 2");
    await expect(
      pagination.getByRole("link", { name: "上一页" }),
    ).toHaveAttribute("href", homeRoute);
    await expect(pagination.getByRole("link", { name: "下一页" })).toHaveCount(
      0,
    );

    const secondPageTops = await cards.evaluateAll((entries) =>
      entries.map((entry) => entry.getBoundingClientRect().top),
    );
    expect(
      secondPageTops.every(
        (top, index) => index === 0 || secondPageTops[index - 1]! < top,
      ),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    await pagination.getByRole("link", { name: "上一页" }).click();
    await expect(page).toHaveURL(new RegExp(`${homeRoute}$`));
    expect(await entryIds()).toEqual(listing.firstPage);
  }
});

test("nested entries preserve relations, topics, metadata, and prose styles", async ({
  page,
}) => {
  await page.goto("/studio/nested/anchor/");
  const projectLink = page.getByRole("link", { name: /访问项目/ });
  await expect(projectLink).toHaveAttribute(
    "href",
    "https://fixture.alune.dev/studio-demo",
  );
  await expect(projectLink).toHaveAttribute("target", "_blank");
  await expect(projectLink).toHaveAttribute("rel", /noopener/);
  await expect(projectLink).toHaveAttribute("rel", /noreferrer/);
  await expect(projectLink).toContainText("在新标签页中打开");
  await expect(page.locator(".article-header__meta")).toContainText("进行中");
  await expect(
    page.locator('time[datetime="2026-08-01T00:00:00.000Z"]'),
  ).toBeVisible();
  await expect(
    page.locator('time[datetime="2026-08-06T00:00:00.000Z"]'),
  ).toBeVisible();
  await expect(page.locator(".content-facts")).toContainText("Builder");
  await expect(page.locator(".content-facts")).toContainText(
    "Verified nested static routes",
  );
  await expect(page.locator(".article-body")).toContainText(
    "This Studio entry links to a related Journal entry.",
  );
  await expect(page.getByRole("link", { name: "返回作品" })).toHaveAttribute(
    "href",
    "/studio/",
  );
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
  await expect(
    page.locator('time[datetime="2026-08-05T00:00:00.000Z"]'),
  ).toBeVisible();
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

test("authored about content and now fallback keep their metadata and mobile reading order", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const expectMobileReadingOrder = async () => {
    const readingOrder = await page
      .locator(".narrative-page__grid")
      .evaluate((grid) => {
        const body = grid
          .querySelector(".narrative-page__body")!
          .getBoundingClientRect();
        const aside = grid
          .querySelector(".narrative-page__aside")!
          .getBoundingClientRect();
        return { bodyBottom: body.bottom, asideTop: aside.top };
      });
    expect(readingOrder.bodyBottom).toBeLessThanOrEqual(readingOrder.asideTop);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  };

  await page.goto("/about/");
  const aboutHeader = page.locator(".narrative-page__header");
  await expect(aboutHeader.locator("h1")).toHaveText("Fixture About");
  await expect(aboutHeader.locator("p:not(.eyebrow)")).toHaveText(
    "About the isolated content fixture.",
  );
  await expect(aboutHeader.locator("time")).toHaveAttribute(
    "datetime",
    "2026-08-07T00:00:00.000Z",
  );
  await expect(aboutHeader).not.toContainText("一个完整且非占位的测试资料。");
  await expect(page.locator(".narrative-page__body")).toHaveText(
    "This page belongs only to the isolated fixture.",
  );
  await expect(page.getByText("用于验证发布配置与内容页面。")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "浏览作品" })).toHaveAttribute(
    "href",
    "/studio/",
  );
  await expect(page.getByRole("link", { name: "阅读文章" })).toHaveAttribute(
    "href",
    "/journal/",
  );
  await expect(
    page.getByRole("link", { name: "查看我的近况" }),
  ).toHaveAttribute("href", "/now/");
  await expect(page.locator(".narrative-page__aside")).toContainText(
    "继续浏览",
  );
  await expectMobileReadingOrder();

  await page.goto("/now/");
  const nowHeader = page.locator(".narrative-page__header");
  await expect(nowHeader.locator("h1")).toHaveText("近况");
  await expect(nowHeader.locator("p:not(.eyebrow)")).toHaveText(
    "正在验证静态内容站点。",
  );
  await expect(nowHeader.locator("time")).toHaveAttribute(
    "datetime",
    "2026-08-07T00:00:00.000Z",
  );
  await expect(page.locator(".narrative-page__body")).toHaveText(
    "正在验证静态内容站点。",
  );
  await expect(
    page.locator(".narrative-page__aside").getByRole("link", { name: "关于" }),
  ).toHaveAttribute("href", "/about/");
  await expect(
    page.locator(".narrative-page__aside").getByRole("link", { name: "作品" }),
  ).toHaveAttribute("href", "/studio/");
  await expect(page.locator(".narrative-page__aside")).toContainText(
    "继续浏览",
  );
  await expectMobileReadingOrder();
});

test("topic index counts published entries and topic groups contain only exact matches", async ({
  page,
}) => {
  await page.goto("/topics/");
  const topicLinks = page.locator(".topics-index [data-topic]");
  await expect(topicLinks).toHaveCount(3);
  await expect(
    page.locator(
      '.topics-index [data-topic="shared-topic"] .topic-link__count',
    ),
  ).toHaveText("2");
  await expect(
    page.locator(
      '.topics-index [data-topic="filler-topic"] .topic-link__count',
    ),
  ).toHaveText("16");
  await expect(
    page.locator(
      '.topics-index [data-topic="long-title-topic"] .topic-link__count',
    ),
  ).toHaveText("1");

  await page.goto("/topics/shared-topic/");
  const groups = page.locator(".topic-group");
  await expect(groups.nth(0).locator(".entry-preview")).toHaveCount(1);
  await expect(groups.nth(0).locator(".entry-preview")).toHaveAttribute(
    "data-entry-id",
    "nested/anchor",
  );
  await expect(groups.nth(1).locator(".entry-preview")).toHaveCount(1);
  await expect(groups.nth(1).locator(".entry-preview")).toHaveAttribute(
    "data-entry-id",
    "notes/anchor",
  );
  await expect(page.getByText("Fixture Draft Secret")).toHaveCount(0);

  await page.goto("/topics/long-title-topic/");
  await expect(
    page.locator(".topic-group").nth(0).locator(".entry-preview"),
  ).toHaveCount(1);
  await expect(
    page.locator(".topic-group").nth(0).locator(".entry-preview"),
  ).toHaveAttribute("data-entry-id", "long-title");
  await expect(
    page.locator(".topic-group").nth(1).locator(".entry-preview"),
  ).toHaveCount(0);
  await expect(
    page.locator(".topic-group").nth(1).getByRole("status"),
  ).toContainText("这个主题下还没有文章。");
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
