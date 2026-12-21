import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveActivityFeedCover } from "#lib/components/home/activityFeedCover.ts";

test("Recent Activity uses the current library cover instead of the old session URL", () => {
  assert.equal(
    resolveActivityFeedCover("/old-session-cover", "/current-library-cover", null),
    "/current-library-cover",
  );
});

test("an explicit cover override has priority over both current and historical covers", () => {
  assert.equal(
    resolveActivityFeedCover("/old-session-cover", "/current-library-cover", "/user-override"),
    "/user-override",
  );
});

test("a session cover remains a fallback when the title is not in the loaded library", () => {
  assert.equal(resolveActivityFeedCover("/session-cover", null, null), "/session-cover");
});

test("empty cover values are skipped safely", () => {
  assert.equal(resolveActivityFeedCover("  ", "", undefined), "");
});
