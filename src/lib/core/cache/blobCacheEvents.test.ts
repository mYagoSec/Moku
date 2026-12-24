import { test } from "node:test";
import assert from "node:assert/strict";
import { createBlobCacheEventBus } from "./blobCacheEvents.ts";

test("notifies every derived cache when a blob URL is invalidated", () => {
  const events = createBlobCacheEventBus();
  const first: string[] = [];
  const second: string[] = [];

  events.subscribe(url => first.push(url));
  events.subscribe(url => second.push(url));
  events.emit("blob:chapter-a/page-4");

  assert.deepEqual(first, ["blob:chapter-a/page-4"]);
  assert.deepEqual(second, ["blob:chapter-a/page-4"]);
});

test("stops notifying a cache after its subscription is removed", () => {
  const events = createBlobCacheEventBus();
  const received: string[] = [];
  const unsubscribe = events.subscribe(url => received.push(url));

  events.emit("blob:chapter-a/page-1");
  unsubscribe();
  events.emit("blob:chapter-b/page-1");

  assert.deepEqual(received, ["blob:chapter-a/page-1"]);
});
