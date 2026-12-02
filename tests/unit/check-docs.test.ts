import { performance } from "node:perf_hooks";

import { describe, expect, it } from "vitest";

import {
  createLineNumberLookup,
  markdownLinks,
  navigationErrors,
} from "../../scripts/check-docs-utils.mjs";

describe("README 主导航契约", () => {
  const navigation = [
    { label: "作品", href: "/studio/" },
    { label: "文章", href: "/journal/" },
  ];

  it("拒绝空的主导航配置", () => {
    expect(navigationErrors("主导航固定为作品、文章。", [])).toEqual([
      "主导航配置不能为空",
    ]);
  });

  it("拒绝 README 声明额外的导航项", () => {
    expect(
      navigationErrors(
        "主导航固定为 **作品**、**文章**、**关于**。\n`/studio/` 和 `/journal/`",
        navigation,
      ),
    ).toEqual(["主导航声明应依次列出：作品、文章"]);
  });

  it("按主导航声明中的顺序核验标签，并独立核验路由", () => {
    const paths = "`/studio/` 和 `/journal/`";
    expect(
      navigationErrors(`主导航固定为作品、文章。\n${paths}`, navigation),
    ).toEqual([]);
    expect(
      navigationErrors(
        `作品与文章\n主导航固定为文章、作品。\n${paths}`,
        navigation,
      ),
    ).toEqual(["主导航声明应依次列出：作品、文章"]);
    expect(
      navigationErrors("主导航固定为作品、文章。\n`/studio/`", navigation),
    ).toEqual(["缺少主导航路径：/journal/"]);
  });
});

describe("documentation link extraction", () => {
  it("preserves inline, image, angle-bracket, and reference link targets and lines", () => {
    const source = [
      "# Links",
      "",
      '[inline](docs/development.md "title")',
      "![image](assets/logo.svg)",
      "[spaced](<path with spaces.md>)",
      "",
      "[reference]: <docs/content-guide.md>",
    ].join("\n");

    expect(markdownLinks(source)).toEqual([
      { target: "docs/development.md", line: 3 },
      { target: "assets/logo.svg", line: 4 },
      { target: "path with spaces.md", line: 5 },
      { target: "docs/content-guide.md", line: 7 },
    ]);
  });

  it.each(["\n", "\r\n"])(
    "keeps reference definitions on their own line with %j endings",
    (newline) => {
      const lines = [
        "",
        "[zero]: zero.md",
        " [one]: one.md",
        "  [two]: two.md",
        "   [three]: three.md",
        "    [four]: four.md",
      ];

      expect(markdownLinks(lines.join(newline))).toEqual([
        { target: "zero.md", line: 2 },
        { target: "one.md", line: 3 },
        { target: "two.md", line: 4 },
        { target: "three.md", line: 5 },
      ]);
    },
  );

  it("handles 20,000 links within a bounded line-lookup budget", () => {
    const linkCount = 20_000;
    const source = Array.from(
      { length: linkCount },
      (_, index) => `[link ${index}](target-${index}.md)`,
    ).join("\n");
    const startedAt = performance.now();

    const links = markdownLinks(source);
    const elapsed = performance.now() - startedAt;

    expect(links).toHaveLength(linkCount);
    expect(links.at(-1)).toEqual({
      target: "target-19999.md",
      line: linkCount,
    });
    expect(elapsed).toBeLessThan(2_000);
  }, 15_000);

  it("keeps a long single-line document on line one", () => {
    const source = `${"x".repeat(1_000_000)}[link](target.md)`;
    const lineNumberAt = createLineNumberLookup(source);

    expect(lineNumberAt(0)).toBe(1);
    expect(lineNumberAt(source.length - 1)).toBe(1);
    expect(markdownLinks(source)).toEqual([{ target: "target.md", line: 1 }]);
  });
});
