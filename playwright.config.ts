import { e2ePort, siteTests } from "./tests/playwright";

const port = e2ePort(0);

export default siteTests(
  "tests/e2e",
  port,
  `node_modules/.bin/astro preview --ignore-lock --host 127.0.0.1 --port ${port}`,
);
