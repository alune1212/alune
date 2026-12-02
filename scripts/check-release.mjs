import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { domainToASCII, URL } from "node:url";

import { parseFrontmatter } from "astro/markdown";

import { siteConfigSchema } from "../src/config/site-schema.ts";
import {
  journalSchema,
  pagesSchema,
  studioSchema,
} from "../src/lib/content.ts";

const root = process.cwd();
const configPath = path.join(root, "src/config/site.config.json");
const errors = [];

const reservedHosts = new Set([
  "example.com",
  "example.org",
  "example.net",
  "localhost",
  "127.0.0.1",
  "[::1]",
]);
const reservedHostSuffixes = [
  ".example.com",
  ".example.org",
  ".example.net",
  ".localhost",
  ".invalid",
  ".test",
];

function isReservedHost(value) {
  const hostname = domainToASCII(value.toLowerCase()).replace(/\.+$/, "");
  return (
    !hostname ||
    reservedHosts.has(hostname) ||
    reservedHostSuffixes.some((suffix) => hostname.endsWith(suffix))
  );
}

const placeholderMarkers = [
  { pattern: /\bTODO\b/i, label: "TODO" },
  { pattern: /\bTBD\b/i, label: "TBD" },
  { pattern: /replace[-_ ]?me/i, label: "replace-me" },
  { pattern: /development preview only/i, label: "development preview copy" },
  { pattern: /仅供开发预览/u, label: "development preview copy" },
  { pattern: /待填写/u, label: "待填写" },
  { pattern: /待补充/u, label: "待补充" },
  { pattern: /占位/u, label: "中文占位内容" },
  { pattern: /临时文案/u, label: "临时文案" },
];
const placeholderValues = [
  {
    pattern: /(?:https?:\/\/)?(?:[\w.-]+\.)?example\.(?:com|org|net)\b/i,
    label: "example domain",
  },
  { pattern: /\bplaceholder\b/i, label: "placeholder value" },
];
const scaffoldCopy = {
  "hero.summary": "第一版定义了系统，最终的故事仍待你书写。",
  "about.lead": "这里留给你的故事、原则，以及串联工作的线索。",
  "now.summary": "网站基础正在成形，内容与品牌语言将在之后展开。",
};

function checkConfigCopy(field, value) {
  const placeholder = [...placeholderMarkers, ...placeholderValues].find(
    ({ pattern }) => pattern.test(value),
  );
  const scaffold = scaffoldCopy[field];
  if (placeholder || (scaffold && value.includes(scaffold))) {
    errors.push(
      `Replace ${placeholder?.label ?? "scaffold copy"} in site config ${field}.`,
    );
  }
}

const metadataHints = {
  placeholder: "Set `placeholder` to false in src/config/site.config.json.",
  siteUrl:
    "Replace `siteUrl` with a valid HTTPS production origin (no placeholder, query, or fragment).",
  "author.name": "Replace the placeholder author name.",
  "author.email": "Replace the placeholder contact email with a valid address.",
};

async function checkSiteConfig(hasAboutPage) {
  let raw;
  try {
    raw = JSON.parse(await readFile(configPath, "utf8"));
  } catch (error) {
    errors.push(
      `无法读取 src/config/site.config.json（${error.code ?? "JSON 格式错误"}）。`,
    );
    return;
  }

  const parsed = siteConfigSchema.safeParse(raw);
  if (!parsed.success) {
    errors.push("Fix invalid fields in src/config/site.config.json.");
    const fields = new Set(
      parsed.error.issues.map(({ path }) => path.join(".")),
    );
    for (const [key, hint] of Object.entries(metadataHints)) {
      if (fields.has(key) || fields.has(key.split(".")[0])) errors.push(hint);
    }
    return;
  }

  const config = parsed.data;
  if (config.placeholder) errors.push(metadataHints.placeholder);
  if (isReservedHost(new URL(config.siteUrl).hostname))
    errors.push(metadataHints.siteUrl);
  if (
    /^(your\b|todo\b|tbd\b|placeholder\b|你的名字)/i.test(config.author.name)
  ) {
    errors.push(metadataHints["author.name"]);
  }
  if (isReservedHost(config.author.email.split("@")[1])) {
    errors.push(metadataHints["author.email"]);
  }

  for (const field of ["name", "title", "description"])
    checkConfigCopy(field, config[field]);
  for (const [field, value] of Object.entries(config.hero))
    checkConfigCopy(`hero.${field}`, value);
  // 首页始终使用近况摘要，关于页只在没有公开正文时使用回退文案。
  checkConfigCopy("now.summary", config.now.summary);
  if (!hasAboutPage) {
    checkConfigCopy("about.lead", config.about.lead);
    checkConfigCopy("about.body", config.about.body);
  }
  config.socials.forEach((social, index) => {
    checkConfigCopy(`socials[${index}].label`, social.label);
    checkConfigCopy(`socials[${index}].href`, social.href);
  });
}

const collectionSchemas = {
  studio: studioSchema,
  journal: journalSchema,
  pages: pagesSchema,
};

function textValues(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(textValues);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(textValues);
  }
  return [];
}

async function publishedEntries(collection) {
  const directory = path.join(root, "src/content", collection);
  let files;

  try {
    files = await readdir(directory, { recursive: true });
  } catch (error) {
    if (error.code !== "ENOENT" || error.path !== directory) {
      errors.push(`无法读取 src/content/${collection}（${error.code}）。`);
    }
    return [];
  }

  const candidates = files.filter(
    (file) =>
      !file.split(path.sep).some((segment) => segment.startsWith(".")) &&
      /\.(md|mdx)$/.test(file),
  );

  const published = [];
  for (const file of candidates) {
    const filename = path.join(directory, file);
    let source;
    try {
      if (!(await stat(filename)).isFile()) continue;
      source = await readFile(filename, "utf8");
    } catch (error) {
      errors.push(
        `无法读取 src/content/${collection}/${file}（${error.code}）。`,
      );
      continue;
    }
    let frontmatterData;
    let body;
    try {
      const parsed = parseFrontmatter(source);
      frontmatterData = parsed.frontmatter;
      body = parsed.content;
    } catch {
      errors.push(`Invalid YAML frontmatter in ${collection} entry ${file}.`);
      continue;
    }
    if (frontmatterData.draft === true) continue;

    // Inspect parsed values and visible body, not authoring comments in YAML.
    const frontmatter = textValues(frontmatterData).join("\n");
    const placeholder = placeholderMarkers.find(({ pattern }) =>
      pattern.test(`${frontmatter}\n${body}`),
    );
    const placeholderFrontmatter = placeholderValues.find(({ pattern }) =>
      pattern.test(frontmatter),
    );

    if (placeholder || placeholderFrontmatter) {
      errors.push(
        `Replace ${placeholder?.label ?? placeholderFrontmatter?.label} in published ${collection} entry ${file}.`,
      );
    }
    const parsedEntry =
      collectionSchemas[collection].safeParse(frontmatterData);
    if (!parsedEntry.success) {
      errors.push(`Fix invalid frontmatter in ${collection} entry ${file}.`);
      continue;
    }
    published.push({ file, data: parsedEntry.data });
  }
  return published;
}

for (const collection of ["studio", "journal"]) {
  const entries = await publishedEntries(collection);
  if (entries.length === 0) {
    errors.push(`Add at least one non-draft ${collection} entry.`);
  }
}

const pages = await publishedEntries("pages");
for (const kind of ["about", "now"]) {
  if (pages.filter(({ data }) => data.kind === kind).length > 1) {
    errors.push(`Keep at most one non-draft ${kind} page.`);
  }
}
await checkSiteConfig(pages.some(({ data }) => data.kind === "about"));

if (errors.length > 0) {
  console.error("Release readiness check failed:\n");
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log("Release metadata and minimum content checks passed.");
