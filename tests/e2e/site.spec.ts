import { expect, test, type Page } from "@playwright/test";

import { expectAccessiblePage } from "../accessibility";

const coreRoutes = [
  "/",
  "/studio/",
  "/journal/",
  "/about/",
  "/now/",
  "/topics/",
] as const;

const primaryNavigation = [
  { label: "作品", href: "/studio/" },
  { label: "文章", href: "/journal/" },
  { label: "关于", href: "/about/" },
] as const;

async function emulateSystemThemeAndWaitForChange(
  page: Page,
  colorScheme: "light" | "dark",
): Promise<void> {
  // Finish registering before emulation so a fast media change cannot be missed.
  await page.evaluate(() => {
    Reflect.set(
      window,
      "themeChangeHandled",
      new Promise<void>((resolve) => {
        const media = window.matchMedia("(prefers-color-scheme: dark)");
        media.addEventListener(
          "change",
          () => window.requestAnimationFrame(() => resolve()),
          { once: true },
        );
      }),
    );
  });
  await page.emulateMedia({ colorScheme });
  await page.evaluate(() => Reflect.get(window, "themeChangeHandled"));
}

test.describe("site structure", () => {
  test("core routes render a document with a main heading", async ({
    page,
  }) => {
    for (const route of coreRoutes) {
      const response = await page.goto(route);

      expect(response, `${route} should return a response`).not.toBeNull();
      expect(
        response?.ok(),
        `${route} should return a successful response`,
      ).toBeTruthy();
      await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
      await expect(page.locator("main")).toBeVisible();
      await expect(
        page.locator("main").getByRole("heading", { level: 1 }).first(),
      ).toBeVisible();
    }
  });

  test("desktop primary navigation exposes the wordmark and fixed destinations", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "The desktop navigation is covered in the desktop project.",
    );

    await page.goto("/");

    const banner = page.getByRole("banner");
    await expect(
      banner.getByRole("link", { name: "跳转到主要内容" }),
    ).toHaveAttribute("href", "#main-content");
    await expect(
      banner.getByRole("link", { name: /首页$/ }).first(),
    ).toHaveAttribute("href", "/");

    const navigation = banner.getByRole("navigation", {
      name: "主导航",
    });
    await expect(navigation.getByRole("link")).toHaveCount(
      primaryNavigation.length,
    );

    for (const item of primaryNavigation) {
      const link = navigation.getByRole("link", {
        name: item.label,
        exact: true,
      });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", item.href);
    }
  });

  test("footer navigation keeps every primary destination", async ({
    page,
  }) => {
    await page.goto("/");

    const navigation = page.getByRole("navigation", { name: "页脚导航" });
    await expect(navigation.getByRole("link")).toHaveCount(
      primaryNavigation.length,
    );

    for (const item of primaryNavigation) {
      await expect(
        navigation.getByRole("link", { name: item.label, exact: true }),
      ).toHaveAttribute("href", item.href);
    }
  });

  test("home sections keep their semantic order and core headings", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "The home structure is covered in the desktop project.",
    );

    await page.goto("/");

    const sectionIds = await page
      .locator("main > section[aria-labelledby]")
      .evaluateAll((sections) =>
        sections.map((section) => section.getAttribute("aria-labelledby")),
      );

    expect(sectionIds).toEqual([
      "hero-title",
      "featured-studio",
      "latest-journal",
      "now-title",
    ]);
    await expect(
      page.locator("main").getByRole("heading", { level: 1 }),
    ).toHaveCount(1);
    await expect(page.locator("#hero-title")).toHaveText(/\S+/);
    await expect(page.locator("#featured-studio")).toHaveText(/\S+/);
    await expect(page.locator("#latest-journal")).toHaveText(/\S+/);
    await expect(page.locator("#now-title")).toHaveText(/\S+/);
  });

  test("production Studio and Journal listings expose their empty states", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "The production empty state is covered in the desktop project.",
    );

    for (const route of ["/studio/", "/journal/"] as const) {
      await page.goto(route);

      const emptyState = page.locator('main [role="status"]');
      await expect(
        emptyState,
        `${route} should show its empty state`,
      ).toHaveCount(1);
      await expect(emptyState.getByRole("heading", { level: 2 })).toHaveCount(
        1,
      );
      await expect(emptyState.getByRole("heading", { level: 2 })).toHaveText(
        /\S+/,
      );
    }
  });

  test("production home exposes both empty states and real zero counts", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "The production home empty states are covered in the desktop project.",
    );

    await page.goto("/");

    for (const id of ["featured-studio", "latest-journal"] as const) {
      const section = page.locator(`main > section[aria-labelledby="${id}"]`);
      await expect(section.getByRole("status")).toHaveCount(1);
      await expect(
        section.getByRole("status").getByRole("heading", {
          level: 2,
        }),
      ).toHaveText(/\S+/);
    }

    const studioMetric = page
      .locator("main dl > div")
      .filter({ has: page.locator("dt", { hasText: /^作品$/ }) });
    const journalMetric = page
      .locator("main dl > div")
      .filter({ has: page.locator("dt", { hasText: /^文章$/ }) });
    await expect(studioMetric.locator("dd")).toHaveText("00");
    await expect(journalMetric.locator("dd")).toHaveText("00");
    await expect(page.getByText(/仅供开发预览/)).toHaveCount(0);
  });

  test("the production topics index explains its empty state", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "The production topics empty state is covered in the desktop project.",
    );

    await page.goto("/topics/");
    const emptyState = page.locator("main [role='status']");
    await expect(emptyState).toHaveCount(1);
    await expect(emptyState.getByRole("heading", { level: 2 })).toHaveText(
      /\S+/,
    );
  });

  test("RSS is served as an XML feed", async ({ request }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "The feed contract is covered in the desktop project.",
    );

    const response = await request.get("/rss.xml");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toMatch(/xml/i);

    const body = await response.text();
    expect(body).toMatch(/<rss\b/i);
    expect(body).toMatch(/<channel>/i);
    expect(body).toMatch(/<language>zh-CN<\/language>/i);
  });

  test("robots.txt advertises the placeholder crawl policy and sitemap", async ({
    request,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "The robots contract is covered in the desktop project.",
    );

    const response = await request.get("/robots.txt");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toMatch(/^text\/plain/i);

    const body = await response.text();
    expect(body).toContain("User-agent: *");
    expect(body).toContain("Disallow: /");
    expect(body).toMatch(/^Sitemap:\s+\S+/m);
  });

  test("placeholder pages expose canonical, description, and noindex metadata", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "The metadata contract is covered in the desktop project.",
    );

    for (const route of coreRoutes) {
      await page.goto(route);

      const description = page.locator('meta[name="description"]');
      await expect(
        description,
        `${route} should have one description`,
      ).toHaveCount(1);
      await expect(description).toHaveAttribute("content", /\S+/);

      const openGraphLocale = page.locator('meta[property="og:locale"]');
      await expect(
        openGraphLocale,
        `${route} should expose the Chinese Open Graph locale`,
      ).toHaveCount(1);
      await expect(openGraphLocale).toHaveAttribute("content", "zh_CN");

      const canonical = page.locator('link[rel="canonical"]');
      await expect(
        canonical,
        `${route} should have one canonical link`,
      ).toHaveCount(1);
      const canonicalHref = await canonical.getAttribute("href");
      expect(
        canonicalHref,
        `${route} canonical href should be present`,
      ).toBeTruthy();
      expect(new URL(canonicalHref!, page.url()).pathname).toBe(route);

      const robots = page.locator('meta[name="robots"]');
      await expect(
        robots,
        `${route} should be noindex while the site is a placeholder`,
      ).toHaveCount(1);
      await expect(robots).toHaveAttribute("content", /noindex/i);
    }
  });

  test("交互脚本加载前按已保存偏好配色", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => localStorage.setItem("alune-theme", "dark"));
    await page.route("**/*", (route) =>
      route.request().resourceType() === "script"
        ? route.abort()
        : route.continue(),
    );
    await page.goto("/");
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  });

  test("交互脚本加载期间另一标签页的最新偏好生效", async ({
    page,
    context,
  }) => {
    const otherPage = await context.newPage();
    await otherPage.emulateMedia({ colorScheme: "light" });
    await otherPage.goto("/");
    await page.emulateMedia({ colorScheme: "light" });
    const controller = Promise.withResolvers<void>();
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() === "script") await controller.promise;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    try {
      await expect(page.locator("main")).toBeVisible();
      await otherPage.getByRole("button", { name: "切换到深色主题" }).click();
    } finally {
      controller.resolve();
    }
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(
      page.getByRole("button", { name: "切换到浅色主题" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("system theme changes are followed until a manual theme choice persists", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");

    const root = page.locator("html");
    const toggle = page.locator("[data-theme-toggle]").first();
    expect(
      await page.evaluate(() => window.localStorage.getItem("alune-theme")),
    ).toBeNull();
    await expect(root).toHaveAttribute("data-theme", "dark");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");

    await page.emulateMedia({ colorScheme: "light" });
    await expect(root).toHaveAttribute("data-theme", "light");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(
      await page.evaluate(() => window.localStorage.getItem("alune-theme")),
    ).toBeNull();

    await toggle.click();
    await expect(root).toHaveAttribute("data-theme", "dark");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(
      await page.evaluate(() => window.localStorage.getItem("alune-theme")),
    ).toBe("dark");

    await emulateSystemThemeAndWaitForChange(page, "dark");
    await emulateSystemThemeAndWaitForChange(page, "light");
    await expect(root).toHaveAttribute("data-theme", "dark");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(root).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("[data-theme-toggle]").first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("keyboard can skip navigation and operate the mobile menu and theme", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/");

    const skipLink = page.getByRole("link", { name: "跳转到主要内容" });
    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
    await expect(page.locator("#main-content")).toBeFocused();

    const menu = page.locator("details.site-header__menu");
    const summary = menu.locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toHaveAttribute("open", "");
    await expect(
      menu.getByRole("navigation", { name: "移动导航" }),
    ).toBeVisible();

    const toggle = page.locator("[data-theme-toggle]").first();
    const currentTheme = await page.locator("html").getAttribute("data-theme");
    await toggle.focus();
    await page.keyboard.press("Space");
    const changedTheme = currentTheme === "dark" ? "light" : "dark";
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      changedTheme,
    );
    await expect(toggle).toHaveAttribute(
      "aria-pressed",
      changedTheme === "dark" ? "true" : "false",
    );
  });

  test("theme controls remain usable when browser storage is unavailable", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("Storage is unavailable", "SecurityError");
        },
      });
    });
    const root = page.locator("html");
    const toggle = page.locator("[data-theme-toggle]").first();

    for (const systemTheme of ["light", "dark"] as const) {
      const otherTheme = systemTheme === "dark" ? "light" : "dark";
      const otherLabel = otherTheme === "dark" ? "深色" : "浅色";
      const systemLabel = systemTheme === "dark" ? "深色" : "浅色";

      await page.emulateMedia({ colorScheme: systemTheme });
      await page.goto("/");
      await expect(root).toHaveAttribute("data-theme", systemTheme);
      await expect(toggle).toHaveAttribute(
        "aria-pressed",
        String(systemTheme === "dark"),
      );
      await expect(toggle).toHaveAccessibleName(`切换到${otherLabel}主题`);

      await page.emulateMedia({ colorScheme: otherTheme });
      await expect(root).toHaveAttribute("data-theme", otherTheme);
      await expect(toggle).toHaveAttribute(
        "aria-pressed",
        String(otherTheme === "dark"),
      );
      await expect(toggle).toHaveAccessibleName(`切换到${systemLabel}主题`);

      await toggle.click();
      await expect(root).toHaveAttribute("data-theme", systemTheme);
      await expect(toggle).toHaveAttribute(
        "aria-pressed",
        String(systemTheme === "dark"),
      );
      await expect(toggle).toHaveAccessibleName(`切换到${otherLabel}主题`);

      await emulateSystemThemeAndWaitForChange(page, systemTheme);
      await emulateSystemThemeAndWaitForChange(page, otherTheme);
      await expect(root).toHaveAttribute("data-theme", systemTheme);

      await page.reload();
      await expect(root).toHaveAttribute("data-theme", otherTheme);

      const desktopArticleLink = page
        .getByRole("navigation", { name: "主导航" })
        .getByRole("link", { name: "文章", exact: true });
      if (await desktopArticleLink.isVisible()) {
        await desktopArticleLink.click();
      } else {
        const menu = page.locator("details.site-header__menu");
        await menu.locator("summary").click();
        await menu.getByRole("link", { name: "文章", exact: true }).click();
      }
      await expect(page).toHaveURL(/\/journal\/$/);
      await expect(root).toHaveAttribute("data-theme", otherTheme);
      await expect(
        page.locator("[data-theme-toggle]").first(),
      ).toHaveAccessibleName(`切换到${systemLabel}主题`);
    }
  });

  test("manual theme choice wins when storage writes are denied", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException("Storage is read-only", "SecurityError");
      };
    });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");

    const root = page.locator("html");
    const toggle = page.locator("[data-theme-toggle]").first();
    await expect(root).toHaveAttribute("data-theme", "dark");
    await toggle.click();
    await expect(root).toHaveAttribute("data-theme", "light");
    expect(
      await page.evaluate(() => window.localStorage.getItem("alune-theme")),
    ).toBeNull();

    await emulateSystemThemeAndWaitForChange(page, "light");
    await emulateSystemThemeAndWaitForChange(page, "dark");
    await expect(root).toHaveAttribute("data-theme", "light");

    await page.reload();
    await expect(root).toHaveAttribute("data-theme", "dark");
  });

  test("theme storage events sync across pages and removal restores system following", async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    const root = page.locator("html");
    await expect(root).toHaveAttribute("data-theme", "dark");

    const otherPage = await context.newPage();
    await otherPage.goto("/");
    await otherPage.evaluate(() => {
      window.localStorage.setItem("alune-theme", "light");
    });
    await expect(root).toHaveAttribute("data-theme", "light");
    await expect(page.locator("[data-theme-toggle]").first()).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await otherPage.evaluate(() => {
      window.localStorage.removeItem("alune-theme");
    });
    await expect(root).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(root).toHaveAttribute("data-theme", "light");

    await otherPage.evaluate(() => {
      window.localStorage.setItem("alune-theme", "dark");
    });
    await expect(root).toHaveAttribute("data-theme", "dark");
    await otherPage.evaluate(() => window.localStorage.clear());
    await expect(root).toHaveAttribute("data-theme", "light");
    await otherPage.close();
  });

  test("reduced motion disables smooth page scrolling and control transitions", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const motion = await page
      .locator("[data-theme-toggle]")
      .first()
      .evaluate((element) => {
        const transition = getComputedStyle(element).transitionDuration;
        const transitionMs = transition.endsWith("ms")
          ? Number.parseFloat(transition)
          : Number.parseFloat(transition) * 1000;
        return {
          scrollBehavior: getComputedStyle(document.documentElement)
            .scrollBehavior,
          transitionMs,
        };
      });
    expect(motion.scrollBehavior).toBe("auto");
    expect(motion.transitionMs).toBeLessThanOrEqual(1);
  });

  test("the generated 404 document renders directly with recovery and noindex", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });

    const response = await page.goto("/404.html");
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe("/404.html");
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);

    await expect(page.locator("main")).toBeVisible();
    await expect(
      page.locator("main").getByRole("heading", { level: 1 }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/i,
    );
    await expect(page.getByRole("link", { name: "返回首页" })).toHaveAttribute(
      "href",
      "/",
    );
    await expectAccessiblePage(page);
  });
});

test.describe("mobile navigation", () => {
  test("mobile menu opens and reaches every primary route", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "mobile-chromium",
      "The mobile menu is covered in the mobile project.",
    );

    for (const item of primaryNavigation) {
      await page.goto("/");
      const homeUrl = page.url();

      const menu = page.locator("details.site-header__menu");
      await expect(menu.locator("summary")).toHaveAttribute(
        "aria-label",
        /导航/,
      );
      await menu.locator("summary").click();

      const navigation = menu.getByRole("navigation", {
        name: "移动导航",
      });
      await expect(navigation).toBeVisible();

      const link = navigation.getByRole("link", {
        name: item.label,
        exact: true,
      });
      await expect(link).toHaveAttribute("href", item.href);
      await link.click();
      await expect(page).toHaveURL(new URL(item.href, homeUrl).href);
      await expect(
        page.locator("main").getByRole("heading", { level: 1 }),
      ).toBeVisible();
    }
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("main content, skip link, and the native mobile menu remain usable", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

    await expect(
      page.locator("main").getByRole("heading", { level: 1 }),
    ).toBeVisible();
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "跳转到主要内容" });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);

    const menu = page.locator("details.site-header__menu");
    const summary = menu.locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(menu).toHaveAttribute("open", "");
    const navigation = menu.getByRole("navigation", { name: "移动导航" });
    await expect(navigation).toBeVisible();
    for (const item of primaryNavigation) {
      await expect(
        navigation.getByRole("link", { name: item.label, exact: true }),
      ).toHaveAttribute("href", item.href);
    }
  });
});
