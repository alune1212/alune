import { siteTests } from "./tests/playwright";

const contentPreviewURL = new URL("http://127.0.0.1:4322");

export default siteTests(
  "tests/e2e-content",
  contentPreviewURL,
  `node scripts/content-test-server.mjs ${contentPreviewURL.port}`,
);
