import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildFilterNodeSelectionSet,
  FILTER_NODE_MAX_GROUP_DEPTH,
  hasFilterNodesBeyondQueryDepth,
} from "./filterQuery.ts";

function nestedGroups(groupCount: number, children: unknown[] = []): unknown[] {
  let nodes = children;
  for (let i = 0; i < groupCount; i++) {
    nodes = [{ __typename: "GroupFilter", name: \`Group \${i}\`, children: nodes }];
  }
  return nodes;
}

test("filter query uses inline fragments instead of a recursive fragment spread", () => {
  const selection = buildFilterNodeSelectionSet();

  assert.equal(selection.includes("fragment FilterNodeFields"), false);
  assert.equal(selection.includes("...FilterNodeFields"), false);
  assert.equal(selection.includes("... on GroupFilter"), true);
  assert.equal(selection.split("children {").length - 1, FILTER_NODE_MAX_GROUP_DEPTH + 1);
});

test("filter query includes the fields for every supported filter variant", () => {
  const selection = buildFilterNodeSelectionSet();

  for (const type of [
    "HeaderFilter",
    "SeparatorFilter",
    "SelectFilter",
    "TextFilter",
    "CheckBoxFilter",
    "TriStateFilter",
    "SortFilter",
    "GroupFilter",
  ]) {
    assert.ok(selection.includes(\`... on \${type} {\`), \`missing selection for \${type}\`);
  }

  assert.ok(selection.includes("values state"));
  assert.ok(selection.includes("hasState index ascending"));
});

test("nested groups up to the supported depth are accepted", () => {
  const leaf = { __typename: "TextFilter", name: "Title", state: "" };

  assert.equal(
    hasFilterNodesBeyondQueryDepth(nestedGroups(FILTER_NODE_MAX_GROUP_DEPTH, [leaf])),
    false,
  );
});

test("a non-empty child list beyond the query depth is reported instead of silently truncated", () => {
  const leaf = { __typename: "TextFilter", name: "Title", state: "" };

  assert.equal(
    hasFilterNodesBeyondQueryDepth(nestedGroups(FILTER_NODE_MAX_GROUP_DEPTH + 1, [leaf])),
    true,
  );
});

test("empty groups at the query boundary remain valid", () => {
  assert.equal(
    hasFilterNodesBeyondQueryDepth(nestedGroups(FILTER_NODE_MAX_GROUP_DEPTH + 1)),
    false,
  );
});

test("incomplete or non-group nodes do not trigger a false depth error", () => {
  assert.equal(hasFilterNodesBeyondQueryDepth(null), false);
  assert.equal(hasFilterNodesBeyondQueryDepth([{ __typename: "TextFilter" }]), false);
});
