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
    "... on SelectFilter { name values state }",
    "... on TextFilter { name state }",
    "... on CheckBoxFilter { name state }",
    "... on TriStateFilter { name state }",
    "... on SortFilter { name values hasState index ascending }",
    "... on GroupFilter { name " + groupChildren + " }",
  ].join("\n");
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
