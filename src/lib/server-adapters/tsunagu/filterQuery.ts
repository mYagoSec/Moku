import type { FilterNode } from "#lib/server-adapters/types.ts";

/**
 * GraphQL does not permit a fragment to spread itself recursively. FilterNode is
 * recursive through GroupFilter.children, so expand that branch to a finite depth.
 *
 * Eight nested groups cover the source filters currently produced by extensions.
 * At the boundary we fetch only child typenames, allowing the caller to detect and
 * reject a tree that would otherwise be returned partially.
 */
export const FILTER_NODE_MAX_GROUP_DEPTH = 8;

export function buildFilterNodeSelectionSet(remainingDepth = FILTER_NODE_MAX_GROUP_DEPTH): string {
  const groupChildren = remainingDepth > 0
    ? "children { " + buildFilterNodeSelectionSet(remainingDepth - 1) + " }"
    : "children { __typename }";

  return [
    "__typename",
    "... on HeaderFilter { name }",
    "... on SeparatorFilter { name }",
    // These union members expose state with incompatible GraphQL types.
    "... on SelectFilter { name values selectState: state }",
    "... on TextFilter { name textState: state }",
    "... on CheckBoxFilter { name checkboxState: state }",
    "... on TriStateFilter { name triState: state }",
    "... on SortFilter { name values hasState index ascending }",
    "... on GroupFilter { name " + groupChildren + " }",
  ].join("\n");
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Invalid native source filter: ${label} is not an object.`);
  }
  return value as Record<string, unknown>;
}

function stringField(value: Record<string, unknown>, field: string): string {
  const fieldValue = value[field];
  if (typeof fieldValue !== "string") {
    throw new Error(`Invalid native source filter: ${field} is not a string.`);
  }
  return fieldValue;
}

function stringListField(value: Record<string, unknown>, field: string): string[] {
  const fieldValue = value[field];
  if (!Array.isArray(fieldValue) || !fieldValue.every((item) => typeof item === "string")) {
    throw new Error(`Invalid native source filter: ${field} is not a string list.`);
  }
  return fieldValue as string[];
}

function integerField(value: Record<string, unknown>, field: string): number {
  const fieldValue = value[field];
  if (typeof fieldValue !== "number" || !Number.isInteger(fieldValue)) {
    throw new Error(`Invalid native source filter: ${field} is not an integer.`);
  }
  return fieldValue;
}

/** Restore the common state property expected by the UI from the GraphQL aliases. */
export function normalizeFilterNodes(nodes: unknown): FilterNode[] {
  if (nodes == null) return [];
  if (!Array.isArray(nodes)) {
    throw new Error("Invalid native source filters: expected a list.");
  }

  return nodes.map((value): FilterNode => {
    const node = record(value, "node");
    const name = stringField(node, "name");

    switch (node.__typename) {
      case "HeaderFilter":
        return { __typename: "HeaderFilter", name };
      case "SeparatorFilter":
        return { __typename: "SeparatorFilter", name };
      case "SelectFilter":
        return {
          __typename: "SelectFilter",
          name,
          values: stringListField(node, "values"),
          state: integerField(node, "selectState"),
        };
      case "TextFilter":
        return {
          __typename: "TextFilter",
          name,
          state: stringField(node, "textState"),
        };
      case "CheckBoxFilter":
        if (typeof node.checkboxState !== "boolean") {
          throw new Error("Invalid native source filter: checkboxState is not a boolean.");
        }
        return { __typename: "CheckBoxFilter", name, state: node.checkboxState };
      case "TriStateFilter":
        return {
          __typename: "TriStateFilter",
          name,
          state: integerField(node, "triState"),
        };
      case "SortFilter":
        return {
          __typename: "SortFilter",
          name,
          values: stringListField(node, "values"),
          hasState: node.hasState === true,
          index: typeof node.index === "number" ? node.index : null,
          ascending: typeof node.ascending === "boolean" ? node.ascending : null,
        };
      case "GroupFilter":
        return {
          __typename: "GroupFilter",
          name,
          children: normalizeFilterNodes(node.children),
        };
      default:
        throw new Error(`Invalid native source filter: unsupported type ${String(node.__typename)}.`);
    }
  });
}

export function hasFilterNodesBeyondQueryDepth(
  nodes: unknown,
  remainingDepth = FILTER_NODE_MAX_GROUP_DEPTH,
): boolean {
  if (!Array.isArray(nodes)) return false;

  return nodes.some((value: unknown) => {
    if (typeof value !== "object" || value === null) return false;

    const node = value as { __typename?: unknown; children?: unknown };
    if (node.__typename !== "GroupFilter") return false;

    const children = Array.isArray(node.children) ? node.children : [];
    if (remainingDepth <= 0) return children.length > 0;

    return hasFilterNodesBeyondQueryDepth(children, remainingDepth - 1);
  });
}
