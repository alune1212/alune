import rawSite from "./site.config.json";
import { siteConfigSchema } from "./site-schema";

export { siteConfigSchema } from "./site-schema";
export type { SiteConfig, SocialLink } from "./site-schema";

export const site = siteConfigSchema.parse(rawSite);
