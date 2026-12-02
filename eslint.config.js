import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import astro from "eslint-plugin-astro";
import tseslint from "typescript-eslint";

const collectionOwner = "src/lib/collections.ts";
const siteOwner = "src/config/site.ts";
const collectionReads = {
  name: "astro:content",
  importNames: ["getCollection", "getEntry", "getEntries"],
  message: "通过 src/lib/collections.ts 读取内容，以应用草稿、排序和关联规则。",
};
const rawSite = {
  group: ["**/site.config.json"],
  message: "从 src/config/site.ts 读取已校验的站点配置。",
};

export default defineConfig(
  {
    ignores: [
      ".astro/**",
      "dist/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  ...[
    {
      files: ["src/**/*.{ts,js,astro}"],
      ignores: [collectionOwner, siteOwner],
      paths: [collectionReads],
      patterns: [rawSite],
    },
    { files: [collectionOwner], patterns: [rawSite] },
    { files: [siteOwner], paths: [collectionReads] },
  ].map(({ files, ignores = [], ...restrictions }) => ({
    files,
    ignores,
    rules: { "no-restricted-imports": ["error", restrictions] },
  })),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ["scripts/**/*.mjs", "*.config.{js,mjs,ts}"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
      },
    },
  },
  {
    files: ["**/*.{ts,tsx,astro}"],
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["**/*.d.ts"],
    rules: {
      "@typescript-eslint/triple-slash-reference": "off",
    },
  },
  {
    files: ["**/*.astro"],
    rules: {
      "astro/prefer-class-list-directive": "error",
    },
  },
);
