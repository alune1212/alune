import type { CollectionEntry } from "astro:content";

import { entryPath } from "./routes";
import type { TopicValue } from "./topics";

export interface EntryPreviewData {
  id: string;
  title: string;
  summary: string;
  href: string;
  kind?: string;
  status?: string;
  date?: Date | string | number;
  topics?: readonly TopicValue[];
  cover?: string;
  coverAlt?: string;
  actionLabel: string;
}

export function studioViewModel(
  entry: CollectionEntry<"studio">,
): EntryPreviewData {
  return {
    id: entry.id,
    title: entry.data.title,
    summary: entry.data.summary,
    href: entryPath("studio", entry.id),
    kind: entry.data.kind,
    status: entry.data.status,
    date: entry.data.updatedAt ?? entry.data.publishedAt,
    topics: entry.data.topics,
    actionLabel: "查看作品",
  };
}

export function journalViewModel(
  entry: CollectionEntry<"journal">,
): EntryPreviewData {
  return {
    id: entry.id,
    title: entry.data.title,
    summary: entry.data.summary,
    href: entryPath("journal", entry.id),
    kind: entry.data.kind,
    date: entry.data.publishedAt ?? entry.data.updatedAt,
    topics: entry.data.topics,
    cover: entry.data.cover,
    coverAlt: entry.data.coverAlt,
    actionLabel: "阅读文章",
  };
}
