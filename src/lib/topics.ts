export interface TopicItem {
  slug: string;
  label?: string;
  count?: number;
}

export type TopicValue = string | TopicItem;

interface TopicEntry {
  data: { topics: readonly string[] };
}

function normalizeTopic(topic: string): string {
  return topic.trim().toLowerCase();
}

export function topicLabel(topic: string): string {
  return normalizeTopic(topic)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function groupEntriesByTopic<T extends TopicEntry>(
  entries: readonly T[],
) {
  const groups: Record<string, T[]> = Object.create(null);
  for (const entry of entries) {
    const slugs = new Set(entry.data.topics.map(normalizeTopic));
    for (const slug of slugs) {
      if (slug) (groups[slug] ??= []).push(entry);
    }
  }
  return Object.entries(groups);
}

export function topicSummaries(entries: readonly TopicEntry[]) {
  return groupEntriesByTopic(entries).map(([slug, group]) => ({
    slug,
    count: group.length,
  }));
}
