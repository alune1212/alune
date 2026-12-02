import { test } from "@playwright/test";

import { expectAccessibleRoutes } from "../accessibility";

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
  await expectAccessibleRoutes(page, coreRoutes);
});
