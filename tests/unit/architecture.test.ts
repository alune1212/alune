import { readFileSync } from "node:fs";
import path from "node:path";
import { ESLint } from "eslint";
import ts from "typescript";
import { expect, it } from "vitest";

const lint = new ESLint();

it.each([
  [
    "src/pages/index.astro",
    'import { getCollection as read } from "astro:content";',
    false,
  ],
  [
    "src/lib/collections.ts",
    'import { getCollection as read } from "astro:content";',
    true,
  ],
  ["src/pages/index.astro", 'import { render } from "astro:content";', true],
  [
    "src/lib/collections.ts",
    'import site from "../config/site.config.json";',
    false,
  ],
  ["src/config/site.ts", 'import site from "./site.config.json";', true],
  ["src/config/site.ts", 'import * as content from "astro:content";', false],
] as const)("校验 %s 的导入权限：%s", async (filePath, statement, allowed) => {
  const code = filePath.endsWith(".astro")
    ? `---\n${statement}\n---\n`
    : statement;
  const [result] = await lint.lintText(code, { filePath });
  expect(result.fatalErrorCount).toBe(0);
  expect(
    result.messages.some((m) => m.ruleId === "no-restricted-imports"),
  ).toBe(!allowed);
});

function assertAcyclic(graph: Map<string, string[]>) {
  const visited = new Set<string>();
  function visit(file: string, chain: string[]) {
    if (chain.includes(file)) throw new Error([...chain, file].join(" → "));
    if (visited.has(file)) return;
    for (const dependency of graph.get(file) ?? [])
      visit(dependency, [...chain, file]);
    visited.add(file);
  }
  for (const file of graph.keys()) visit(file, []);
}

it("报告包含间接循环的导入路径", () => {
  expect(() =>
    assertAcyclic(
      new Map([
        ["a", ["b"]],
        ["b", ["c"]],
        ["c", ["a"]],
      ]),
    ),
  ).toThrow("a → b → c → a");
});

it("核心模块依赖保持在 lib 与 config 内且无环", () => {
  const root = process.cwd();
  const { config } = ts.readConfigFile("tsconfig.json", ts.sys.readFile);
  const { options, fileNames } = ts.parseJsonConfigFileContent(
    config,
    ts.sys,
    root,
  );
  const relative = (file: string) =>
    path.relative(root, file).split(path.sep).join("/");
  const core = /^src\/(lib|config)\//;
  const files = fileNames
    .map(relative)
    .filter((file) => core.test(file) && file.endsWith(".ts"));
  expect(files).toContain("src/lib/collections.ts");
  const graph = new Map<string, string[]>();
  for (const file of files) {
    const dependencies: string[] = [];
    for (const { fileName } of ts.preProcessFile(
      readFileSync(file, "utf8"),
      true,
      true,
    ).importedFiles) {
      const { resolvedModule } = ts.resolveModuleName(
        fileName,
        path.resolve(file),
        options,
        ts.sys,
      );
      if (resolvedModule?.isExternalLibraryImport) continue;
      // Astro 模板和样式由 Vite 解析，TypeScript 不一定会返回文件名。
      const target =
        resolvedModule?.resolvedFileName ??
        (fileName.startsWith(".")
          ? path.resolve(path.dirname(file), fileName)
          : undefined);
      if (!target) continue;
      const dependency = relative(target);
      expect(dependency, `${file} → ${dependency}`).toMatch(core);
      dependencies.push(dependency);
    }
    graph.set(file, dependencies);
  }
  assertAcyclic(graph);
});
