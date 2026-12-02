import { siteTests } from "./tests/playwright";

const previewURL = new URL("http://127.0.0.1:4321");

export default siteTests(
  "tests/e2e",
  previewURL,
  `node_modules/.bin/astro preview --ignore-lock --host ${previewURL.hostname} --port ${previewURL.port}`,
);
