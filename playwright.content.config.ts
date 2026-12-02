import { e2ePort, siteTests } from "./tests/playwright";

const port = e2ePort(1);

export default siteTests(
  "tests/e2e-content",
  port,
  `node scripts/content-test-server.mjs ${port}`,
);
