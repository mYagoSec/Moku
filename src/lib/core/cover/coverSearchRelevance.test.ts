import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreCoverSearchTitle } from "#lib/core/cover/coverSearchRelevance.ts";

test("ranks exact and title-prefix cover matches first", () => {
  assert.equal(scoreCoverSearchTitle("Naruto", "Naruto"), 1);
  assert.equal(scoreCoverSearchTitle("Naruto", "Naruto Shippuden"), 0.98);
});

test("accepts a title phrase inside subtitles and punctuation variants", () => {
  assert.equal(scoreCoverSearchTitle("One Piece", "The World of One Piece"), 0.96);
  assert.equal(scoreCoverSearchTitle("JoJo's Bizarre Adventure", "JoJo Bizarre Adventure: Part 4"), 0.98);
});

test("matches meaningful query terms in order with a small subtitle gap", () => {
  assert.equal(scoreCoverSearchTitle("Beginning the End", "The Beginning After the End"), 0.81);
  assert.equal(scoreCoverSearchTitle("Dragon Ball Z", "Dragon Ball Super Z"), 0.87);
});

test("rejects reversed terms and titles with excessive gaps", () => {
  assert.equal(scoreCoverSearchTitle("Blue Lock", "Lock Blue Academy"), 0);
  assert.equal(scoreCoverSearchTitle("Beginning End", "Beginning of an Unexpected End"), 0);
});

test("rejects unrelated results and accidental partial-word matches", () => {
  assert.equal(scoreCoverSearchTitle("Naruto", "Narutox Academy"), 0);
  assert.equal(scoreCoverSearchTitle("Naruto", "Bleach"), 0);
});

test("normalizes diacritics and preserves non-Latin titles", () => {
  assert.equal(scoreCoverSearchTitle("Cafe", "Café"), 1);
  assert.equal(scoreCoverSearchTitle("進撃の巨人", "進撃の巨人"), 1);
});

test("does not produce matches for empty or punctuation-only queries", () => {
  assert.equal(scoreCoverSearchTitle("", "Naruto"), 0);
  assert.equal(scoreCoverSearchTitle("---", "Naruto"), 0);
});
