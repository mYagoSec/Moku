import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildFilterNodeSelectionSet,
  FILTER_NODE_MAX_GROUP_DEPTH,
  hasFilterNodesBeyondQueryDepth,
  normalizeFilterNodes,
} from "./filterQuery.ts";

function nestedGroups(groupCount: number, children: unknown[] = []): unknown[] {
  let nodes = children;
  for (let i = 0; i < groupCount; i++) {
    nodes = [{ __typename: "GroupFilter", name: "Group " + i, children: nodes }];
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

test("filter query aliases state for union members with different GraphQL types", () => {
  const selection = buildFilterNodeSelectionSet();

  for (const fragment of [
    "... on SelectFilter { name values selectState: state }",
    "... on TextFilter { name textState: state }",
    "... on CheckBoxFilter { name checkboxState: state }",
    "... on TriStateFilter { name triState: state }",
  ]) {
    assert.ok(selection.includes(fragment), "missing aliased selection " + fragment);
  }

  assert.equal(selection.includes("... on SelectFilter { name values state }"), false);
  assert.equal(selection.includes("... on TextFilter { name state }"), false);
  assert.equal(selection.includes("... on CheckBoxFilter { name state }"), false);
  assert.equal(selection.includes("... on TriStateFilter { name state }"), false);
  assert.ok(selection.includes("hasState index ascending"));
});

test("normalization restores filter states and recursively normalizes groups", () => {
  const raw = [
    { __typename: "SelectFilter", name: "Order", values: ["Newest", "Oldest"], selectState: 1 },
    { __typename: "TextFilter", name: "Title", textState: "Naruto" },
    { __typename: "CheckBoxFilter", name: "Only translated", checkboxState: true },
    { __typename: "TriStateFilter", name: "Genres", triState: 2 },
    {
      __typename: "GroupFilter",
      name: "More",
      children: [{ __typename: "TextFilter", name: "Author", textState: "Kishimoto" }],
    },
    { __typename: "SortFilter", name: "Sort", values: ["A", "B"], hasState: true, index: 1, ascending: false },
  ];

  assert.deepEqual(normalizeFilterNodes(raw), [
    { __typename: "SelectFilter", name: "Order", values: ["Newest", "Oldest"], state: 1 },
    { __typename: "TextFilter", name: "Title", state: "Naruto" },
    { __typename: "CheckBoxFilter", name: "Only translated", state: true },
    { __typename: "TriStateFilter", name: "Genres", state: 2 },
    {
      __typename: "GroupFilter",
      name: "More",
      children: [{ __typename: "TextFilter", name: "Author", state: "Kishimoto" }],
    },
    { __typename: "SortFilter", name: "Sort", values: ["A", "B"], hasState: true, index: 1, ascending: false },
  ]);
});

test("normalization rejects malformed aliased state instead of returning broken controls", () => {
  assert.throws(
    () => normalizeFilterNodes([{ __typename: "TextFilter", name: "Title", textState: 42 }]),
    /textState is not a string/,
  );
});

test("nested groups up to the supported depth are accepted", () => {
  const leaf = { __typename: "TextFilter", name: "Title", textState: "" };

  assert.equal(
    hasFilterNodesBeyondQueryDepth(nestedGroups(FILTER_NODE_MAX_GROUP_DEPTH, [leaf])),
    false,
  );
});

test("a non-empty child list beyond the query depth is reported instead of silently truncated", () => {
  const leaf = { __typename: "TextFilter", name: "Title", textState: "" };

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
