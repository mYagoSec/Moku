import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildTagSearchPlans,
  isNativeTagFilterAuthoritative,
  matchesTagMode,
} from "#lib/components/browse/lib/searchFilter.ts";

test("AND queries one candidate tag and verifies every selected tag", () => {
  const plans = buildTagSearchPlans(["Action", "Comedy", "Fantasy"], "AND");
  assert.deepEqual(plans, [{
    queryTag: "Action",
    validationTags: ["Action", "Comedy", "Fantasy"],
  }]);
});

test("OR creates one independent query per selected tag", () => {
  const plans = buildTagSearchPlans(["Action", "Comedy", "Fantasy"], "OR");
  assert.deepEqual(plans, [
    { queryTag: "Action", validationTags: ["Action"] },
    { queryTag: "Comedy", validationTags: ["Comedy"] },
    { queryTag: "Fantasy", validationTags: ["Fantasy"] },
  ]);
});

test("tag search plans remove empty and duplicate tags without changing order", () => {
  assert.deepEqual(buildTagSearchPlans([" Action ", "", "action", "Comedy"], "OR"), [
    { queryTag: "Action", validationTags: ["Action"] },
    { queryTag: "Comedy", validationTags: ["Comedy"] },
  ]);
});

test("status-only browsing has one plan that uses the popular endpoint", () => {
  assert.deepEqual(buildTagSearchPlans([], "AND"), [
    { queryTag: null, validationTags: [] },
  ]);
});

test("a native filter is trusted for a one-tag query", () => {
  const [plan] = buildTagSearchPlans(["Action"], "AND");
  assert.equal(isNativeTagFilterAuthoritative(plan, 1, "AND"), true);
});

test("a partial native filter cannot bypass remaining AND tags", () => {
  const [plan] = buildTagSearchPlans(["Action", "Comedy"], "AND");
  assert.equal(isNativeTagFilterAuthoritative(plan, 1, "AND"), false);
});

test("OR trusts each separately filtered tag query", () => {
  const plans = buildTagSearchPlans(["Action", "Comedy"], "OR");
  assert.equal(isNativeTagFilterAuthoritative(plans[0], 1, "OR"), true);
  assert.equal(isNativeTagFilterAuthoritative(plans[1], 1, "OR"), true);
});

test("local tag matching keeps AND and OR semantics", () => {
  const manga = { genre: ["Action", "Fantasy"] };
  assert.equal(matchesTagMode(manga, ["Action", "Fantasy"], "AND"), true);
  assert.equal(matchesTagMode(manga, ["Action", "Comedy"], "AND"), false);
  assert.equal(matchesTagMode(manga, ["Action", "Comedy"], "OR"), true);
  assert.equal(matchesTagMode(manga, ["Romance", "Comedy"], "OR"), false);
});
