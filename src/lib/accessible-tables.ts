interface TableNode {
  properties?: Record<string, unknown>;
}

export function accessibleTables() {
  return {
    name: "accessible-tables",
    element: {
      filter: ["table"],
      visit(
        node: TableNode,
        context: {
          setProperty: (node: TableNode, key: string, value: number) => void;
        },
      ) {
        // Explicit focus keeps overflow scrolling available without JavaScript.
        if (node.properties?.tabIndex === undefined) {
          context.setProperty(node, "tabIndex", 0);
        }
      },
    },
  };
}
