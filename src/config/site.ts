import rawSite from "./site.config.json";
import { siteConfigSchema } from "./site-schema";

export const site = siteConfigSchema.parse(rawSite);
