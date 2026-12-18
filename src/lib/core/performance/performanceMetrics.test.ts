import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clearPerformanceMetrics,
  getPerformanceMetricsSnapshot,
  graphQLOperationName,
  recordGraphQLRequest,
  recordPerformanceSample,
  startGraphQLRequest,
  startPerformanceSpan,
} from "#lib/core/performance/performanceMetrics.ts";

test("extracts only named or anonymous GraphQL operation names", () => {
  assert.equal(graphQLOperationName("query ResolveMedia($id: ID!) { resolveMedia(id: $id) { id } }"), "ResolveMedia");
  assert.equal(graphQLOperationName("mutation { updateThing }"), "anonymous-mutation");
  assert.equal(graphQLOperationName("subscription Watch { updates }"), "Watch");
  assert.equal(graphQLOperationName("fragment Fields on Media { id }"), "unknown");
});

test("records GraphQL counts, failures and latency aggregates without request payloads", () => {
  clearPerformanceMetrics();
  recordGraphQLRequest("Library", 10, true);
  recordGraphQLRequest("Library", 30, true);
  recordGraphQLRequest("ResolveMedia", 50, false);

  const snapshot = getPerformanceMetricsSnapshot();
  assert.equal(snapshot.totalRequests, 3);
  assert.equal(snapshot.failedRequests, 1);
  assert.deepEqual(
    snapshot.operations.map((item) => ({
      operation: item.operation,
      count: item.count,
      failures: item.failures,
      averageDurationMs: item.averageDurationMs,
      maxDurationMs: item.maxDurationMs,
    })),
    [
      { operation: "Library", count: 2, failures: 0, averageDurationMs: 20, maxDurationMs: 30 },
      { operation: "ResolveMedia", count: 1, failures: 1, averageDurationMs: 50, maxDurationMs: 50 },
    ],
  );
});

test("finishes a performance span once and captures requests in its window", () => {
  clearPerformanceMetrics();
  const finish = startPerformanceSpan("preview.metadata");
  recordGraphQLRequest("LibraryEntry", 8, true);
  finish("success");
  finish("error");

  const [sample] = getPerformanceMetricsSnapshot().samples;
  assert.equal(sample.name, "preview.metadata");
  assert.equal(sample.requestCount, 1);
  assert.equal(sample.status, "success");
  assert.ok(sample.durationMs >= 0);
});

test("keeps a bounded recent sample list and clears metrics independently", () => {
  clearPerformanceMetrics();
  for (let index = 0; index < 180; index++) {
    recordPerformanceSample("browse.source.page", index, "success");
  }
  let snapshot = getPerformanceMetricsSnapshot(24, 12);
  assert.equal(snapshot.samples.length, 24);
  assert.equal(snapshot.samples[0].durationMs, 179);
  assert.equal(snapshot.totalRequests, 0);

  clearPerformanceMetrics();
  snapshot = getPerformanceMetricsSnapshot();
  assert.equal(snapshot.samples.length, 0);
  assert.equal(snapshot.operations.length, 0);
  assert.equal(snapshot.totalRequests, 0);
});

test("ignores requests and spans that started before a clear", () => {
  clearPerformanceMetrics();
  const finish = startPerformanceSpan("preview.metadata");
  const finishRequest = startGraphQLRequest("LibraryEntry");
  clearPerformanceMetrics();

  finishRequest(12, true);
  finish("success");

  const snapshot = getPerformanceMetricsSnapshot();
  assert.equal(snapshot.totalRequests, 0);
  assert.equal(snapshot.samples.length, 0);
});

test("counts a request in a workflow when it starts, even if it finishes later", () => {
  clearPerformanceMetrics();
  const finishSpan = startPerformanceSpan("preview.metadata");
  const finishRequest = startGraphQLRequest("LibraryEntry");
  finishSpan();
  finishRequest(18, true);

  const snapshot = getPerformanceMetricsSnapshot();
  assert.equal(snapshot.samples[0].requestCount, 1);
  assert.equal(snapshot.totalRequests, 1);
  assert.equal(snapshot.operations[0].count, 1);
});
