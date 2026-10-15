import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

import { site } from "./src/config/site";
import { accessibleTables } from "./src/lib/accessible-tables";

export default defineConfig({
  site: site.siteUrl,
  output: "static",
  trailingSlash: "always",
  integrations: [
    mdx(),
    sitemap(),
    {
      name: "accessible-tables",
      hooks: {
        "astro:config:setup": ({ config }) => {
          const { options } = config.markdown.processor;
          if (
            !("hastPlugins" in options) ||
            !Array.isArray(options.hastPlugins)
          ) {
            throw new Error(
              "Accessible tables require the Sätteri Markdown processor.",
            );
          }
          options.hastPlugins.push(accessibleTables());
        },
      },
    },
  ],
  markdown: {
    shikiConfig: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
      wrap: false,
    },
  },
  vite: {
    build: {
      assetsInlineLimit: 0,
    },
  },
});
