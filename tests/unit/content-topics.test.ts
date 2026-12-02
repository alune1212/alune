import { describe, expect, it } from "vitest";

import {
  groupEntriesByTopic,
  topicLabel,
  topicSummaries,
} from "../../src/lib/topics";

describe("内容主题", () => {
  it("数字主题排在前面，其他主题保留首次出现顺序，同一条目计数一次", () => {
    const entries = [
      { data: { topics: ["web", "10", " WEB ", "2", "constructor"] } },
      { data: { topics: ["2", "visual-design", "web"] } },
    ];
    expect(topicSummaries(entries)).toEqual([
      { slug: "2", count: 2 },
      { slug: "10", count: 1 },
      { slug: "web", count: 2 },
      { slug: "constructor", count: 1 },
      { slug: "visual-design", count: 1 },
    ]);
  });

  it("将条目分配到每个对应主题中，并保留输入条目的顺序", () => {
    const first = { id: "first", data: { topics: ["web", "constructor"] } };
    const second = { id: "second", data: { topics: ["web"] } };
    const untagged = { id: "untagged", data: { topics: [] } };
    expect(groupEntriesByTopic([first, untagged, second])).toEqual([
      ["web", [first, second]],
      ["constructor", [first]],
    ]);
  });

  it("格式化主题显示名称", () => {
    expect(topicLabel("design-systems")).toBe("Design Systems");
  });
});
