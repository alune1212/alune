import { z } from "astro/zod";

/** Stable slugs are public URL components and are intentionally conservative. */
export const slugSchema = z
  .string()
  .min(1, "slug is required")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must use lowercase kebab-case");

/**
 * Astro entry IDs may include directories, while related references should
 * never contain whitespace or punctuation that can be mistaken for a URL.
 */
export const stableIdSchema = z
  .string()
  .min(1, "stable ID is required")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._/-]*$/,
    "stable ID contains unsupported characters",
  );

const nonEmptyString = z.string().trim().min(1);
const safeExternalUrlSchema = z.url({ abort: true }).refine(
  (value) => {
    const url = new URL(value);
    if (url.protocol === "https:") return true;
    if (url.protocol !== "http:") return false;

    return (
      url.hostname === "localhost" ||
      url.hostname.endsWith(".localhost") ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "[::1]"
    );
  },
  {
    message: "external links must use HTTPS (HTTP is allowed only locally)",
  },
);
const topicSchema = slugSchema;
const topicsSchema = z
  .array(topicSchema)
  .default([])
  .superRefine((topics, context) => {
    if (new Set(topics).size !== topics.length) {
      context.addIssue({
        code: "custom",
        message: "topics must be unique",
      });
    }
  });
const referencesSchema = z
  .array(stableIdSchema)
  .default([])
  .superRefine((references, context) => {
    if (new Set(references).size !== references.length) {
      context.addIssue({
        code: "custom",
        message: "references must be unique",
      });
    }
  });

export const contentDateSchema = z.coerce.date();
const coverSchema = nonEmptyString.refine(
  (value) =>
    (value.startsWith("/") && !value.startsWith("//")) ||
    safeExternalUrlSchema.safeParse(value).success,
  {
    message: "cover must use a root-relative path or a safe HTTPS URL",
  },
);

const commonFields = {
  title: nonEmptyString,
  summary: nonEmptyString,
  draft: z.boolean().default(false),
  publishedAt: contentDateSchema.optional(),
  updatedAt: contentDateSchema.optional(),
  featured: z.boolean().default(false),
  order: z.number().int().default(0),
  topics: topicsSchema,
};

const toolLinksSchema = z
  .object({
    launch: safeExternalUrlSchema,
    source: safeExternalUrlSchema.optional(),
  })
  .strict();

const generalLinksSchema = z
  .object({
    primary: safeExternalUrlSchema.optional(),
    source: safeExternalUrlSchema.optional(),
  })
  .strict();

const openSourceLinksSchema = z
  .object({
    primary: safeExternalUrlSchema.optional(),
    source: safeExternalUrlSchema,
  })
  .strict();

export const studioStatusSchema = z.enum([
  "idea",
  "building",
  "active",
  "paused",
  "archived",
]);

const studioBaseSchema = z
  .object({
    ...commonFields,
    status: studioStatusSchema,
    relatedJournal: referencesSchema,
  })
  .strict();

function validateDates<T extends { publishedAt?: Date; updatedAt?: Date }>(
  value: T,
  context: z.RefinementCtx,
): void {
  if (
    value.publishedAt &&
    value.updatedAt &&
    value.updatedAt < value.publishedAt
  ) {
    context.addIssue({
      code: "custom",
      path: ["updatedAt"],
      message: "updatedAt cannot be earlier than publishedAt",
    });
  }
}

export const studioSchema = z
  .discriminatedUnion("kind", [
    studioBaseSchema.extend({
      kind: z.literal("project"),
      links: generalLinksSchema,
      role: nonEmptyString.optional(),
      outcomes: z.array(nonEmptyString).optional(),
    }),
    studioBaseSchema.extend({
      kind: z.literal("tool"),
      links: toolLinksSchema,
    }),
    studioBaseSchema.extend({
      kind: z.literal("experiment"),
      links: generalLinksSchema,
    }),
    studioBaseSchema.extend({
      kind: z.literal("open-source"),
      links: openSourceLinksSchema,
    }),
  ])
  .superRefine(validateDates);

export const journalSchema = z
  .object({
    ...commonFields,
    kind: z.enum(["essay", "note", "devlog", "update"]),
    series: nonEmptyString.optional(),
    relatedStudio: referencesSchema,
    cover: coverSchema.optional(),
    coverAlt: nonEmptyString.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    validateDates(value, context);
    if (!value.draft && !value.publishedAt) {
      context.addIssue({
        code: "custom",
        path: ["publishedAt"],
        message: "publishedAt is required for non-draft journal entries",
      });
    }
    if (value.cover && !value.coverAlt) {
      context.addIssue({
        code: "custom",
        path: ["coverAlt"],
        message: "coverAlt is required when cover is provided",
      });
    }
    if (!value.cover && value.coverAlt) {
      context.addIssue({
        code: "custom",
        path: ["coverAlt"],
        message: "coverAlt requires a cover image",
      });
    }
  });

export const pagesSchema = z
  .object({
    kind: z.enum(["about", "now"]),
    title: nonEmptyString,
    summary: nonEmptyString,
    draft: z.boolean().default(false),
    updatedAt: contentDateSchema,
  })
  .strict();

export type StudioData = z.infer<typeof studioSchema>;
export type JournalData = z.infer<typeof journalSchema>;
export type PageData = z.infer<typeof pagesSchema>;

/** Return a new list, excluding draft entries only for production views. */
export function filterDrafts<T extends { data: { draft?: boolean } }>(
  entries: readonly T[],
  options: { production?: boolean } = {},
): T[] {
  return options.production
    ? entries.filter((entry) => entry.data.draft !== true)
    : [...entries];
}

type DatedEntry = {
  id: string;
  data: {
    title?: string;
    updatedAt?: Date | string;
    publishedAt?: Date | string;
  };
};

function timestamp(value: Date | string | undefined): number {
  if (!value) return Number.NEGATIVE_INFINITY;
  const time = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

function compareTitleAndId(left: DatedEntry, right: DatedEntry): number {
  return (
    (left.data.title ?? "").localeCompare(right.data.title ?? "") ||
    left.id.localeCompare(right.id)
  );
}

/** 作品先看精选和编辑顺序，再按最近更新、标题和 ID 排序。 */
export function sortByFeaturedAndDate<
  T extends DatedEntry & { data: { featured?: boolean; order?: number } },
>(entries: readonly T[]): T[] {
  const updatedTimestamp = ({ data }: T) =>
    timestamp(data.updatedAt ?? data.publishedAt);
  return [...entries].sort((left, right) => {
    const featuredDifference =
      Number(Boolean(right.data.featured)) -
      Number(Boolean(left.data.featured));
    if (featuredDifference) return featuredDifference;

    const orderDifference = (left.data.order ?? 0) - (right.data.order ?? 0);
    if (orderDifference) return orderDifference;

    return (
      updatedTimestamp(right) - updatedTimestamp(left) ||
      compareTitleAndId(left, right)
    );
  });
}

/** 文章归档优先使用发布日期，不受精选和编辑顺序影响。 */
export function sortByPublishedDate<T extends DatedEntry>(
  entries: readonly T[],
): T[] {
  const publishedTimestamp = ({ data }: T) =>
    timestamp(data.publishedAt ?? data.updatedAt);
  return [...entries].sort(
    (left, right) =>
      publishedTimestamp(right) - publishedTimestamp(left) ||
      compareTitleAndId(left, right),
  );
}

function findMissingReferences<
  Source extends { id: string; data: object },
  Target extends { id: string },
>(
  sources: readonly Source[],
  targets: readonly Target[],
  relation: "relatedJournal" | "relatedStudio",
): Array<{ sourceId: string; reference: string }> {
  const targetIds = new Set(targets.map(({ id }) => id));
  const missing: Array<{ sourceId: string; reference: string }> = [];
  for (const source of sources) {
    const references = (source.data as Record<string, unknown>)[relation];
    if (!Array.isArray(references)) continue;
    for (const reference of references) {
      if (typeof reference === "string" && !targetIds.has(reference)) {
        missing.push({ sourceId: source.id, reference });
      }
    }
  }
  return missing;
}

export function assertValidReferences<
  Source extends { id: string; data: object },
  Target extends { id: string },
>(
  sources: readonly Source[],
  targets: readonly Target[],
  relation: "relatedJournal" | "relatedStudio",
  collectionName: string = relation,
): void {
  const missing = findMissingReferences(sources, targets, relation);
  if (missing.length) {
    const detail = missing
      .map(({ sourceId, reference }) => `${sourceId} -> ${reference}`)
      .join(", ");
    throw new Error(`${collectionName} contains missing references: ${detail}`);
  }
}
