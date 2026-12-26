import { test } from "node:test";
import assert from "node:assert/strict";
import { withCoverBust } from "#lib/core/cover/coverBustUrl.ts";

test("adds a media ID and bust token while retaining auth query and fragment", () => {
  const result = withCoverBust("/proxy/cover/42?token=secret#crop", "42", 123);
  const url = new URL(result, "https://moku.invalid");
  assert.equal(url.pathname, "/proxy/cover/42");
  assert.equal(url.searchParams.get("token"), "secret");
  assert.equal(url.searchParams.get("id"), "42");
  assert.equal(url.searchParams.get("v"), "123");
  assert.equal(url.hash, "#crop");
});

test("adds a media ID without a version token before the fragment", () => {
  assert.equal(withCoverBust("/cover/42?size=small#preview", "42", 0), "/cover/42?size=small&id=42#preview");
});

test("does not rewrite URLs without a media identity", () => {
  assert.equal(withCoverBust("/cover/42?size=small", null, 123), "/cover/42?size=small");
});