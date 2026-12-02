import { afterEach, describe, expect, it, vi } from "vitest";

import { e2ePort } from "../playwright";

describe("浏览器测试端口", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    [undefined, 4321],
    ["1", 1],
    ["80", 80],
    ["50421", 50421],
    ["65534", 65534],
  ] as const)("按起始端口 %s 分配两个相邻端口", (input, first) => {
    vi.stubEnv("ALUNE_E2E_PORT", input);
    expect([e2ePort(0), e2ePort(1)]).toEqual([first, first + 1]);
  });

  it.each(["", "0", "-1", "1.5", "1e3", " 4321", "65535", "65536"])(
    "拒绝无效起始端口 %j",
    (input) => {
      vi.stubEnv("ALUNE_E2E_PORT", input);
      expect(() => e2ePort(0)).toThrow("ALUNE_E2E_PORT");
    },
  );
});
