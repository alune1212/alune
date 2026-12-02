import assert from "node:assert/strict";
import { dev } from "astro";

process.env.NODE_ENV = "development";
const server = await dev({
  server: { host: "127.0.0.1", port: 0 },
  logLevel: "error",
});
try {
  const origin = `http://127.0.0.1:${server.address.port}`;
  const article = await fetch(new URL("/journal/draft-note/", origin));
  assert.equal(article.status, 200, "开发环境应能打开草稿详情");
  assert.ok(
    (await article.text()).includes("Fixture Draft Secret"),
    "草稿页应显示文章标题",
  );

  const feed = await fetch(new URL("/rss.xml", origin));
  assert.equal(feed.status, 200, "开发环境应能打开 RSS");
  const xml = await feed.text();
  assert.ok(xml.includes("Fixture Journal Anchor"), "RSS 应包含公开文章");
  assert.ok(
    !/Fixture Draft Secret|\/journal\/draft-note\//.test(xml),
    "开发环境的 RSS 应排除草稿",
  );
} finally {
  await server.stop();
}
