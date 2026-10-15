import { describe, expect, it, vi } from "vitest";

import { accessibleTables } from "../../src/lib/accessible-tables";

describe("accessible Markdown tables", () => {
  it("adds keyboard focus through the native HTML plugin context", () => {
    const plugin = accessibleTables();
    const table = { properties: { ariaLabel: "Results" } };
    const setProperty = vi.fn();

    expect(plugin.element.filter).toEqual(["table"]);
    plugin.element.visit(table, { setProperty });

    expect(setProperty).toHaveBeenCalledWith(table, "tabIndex", 0);
    expect(table.properties).toEqual({ ariaLabel: "Results" });
  });

  it("preserves authored focus behavior", () => {
    const setProperty = vi.fn();
    accessibleTables().element.visit(
      { properties: { tabIndex: 0 } },
      { setProperty },
    );
    expect(setProperty).not.toHaveBeenCalled();
  });
});
