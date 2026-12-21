import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clearPerformanceMetrics,
  buildPerformanceMetricsReport,
  buildExtensionPerformanceReport,
  buildBackendPerformanceReport,
  isExtensionPerformanceEvent,
  isBackendPerformanceEvent,
  getPerformanceMetricsSnapshot,
  measurePerformanceAsync,
  graphQLOperationName,
  graphQLRequestOperationName,
  graphQLFailureCategory,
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

test("sends operationName only for explicitly named GraphQL operations", () => {
  assert.equal(graphQLRequestOperationName("query About { about { name } }"), "About");
  assert.equal(graphQLRequestOperationName("mutation SaveThing { saveThing }"), "SaveThing");
  assert.equal(graphQLRequestOperationName("query { about { name } }"), undefined);
  assert.equal(graphQLRequestOperationName("fragment Fields on Media { id }"), undefined);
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

test("measures async phases separately and preserves success and failure outcomes", async () => {
  clearPerformanceMetrics();

  const folders = await measurePerformanceAsync("library.load.folders", async () => {
    recordGraphQLRequest("Folders", 12, true);
    return ["Saved"];
  });
  assert.deepEqual(folders, ["Saved"]);

  const failure = new Error("private folder lookup detail");
  await assert.rejects(
    measurePerformanceAsync("library.load.orphaned_downloads", async () => {
      recordGraphQLRequest("OrphanedDownloads", 15, false);
      throw failure;
    }),
    failure,
  );

  const snapshot = getPerformanceMetricsSnapshot();
  const foldersSample = snapshot.samples.find((sample) => sample.name === "library.load.folders");
  const orphanedSample = snapshot.samples.find((sample) => sample.name === "library.load.orphaned_downloads");
  assert.ok(foldersSample);
  assert.ok(orphanedSample);
  assert.equal(foldersSample.status, "success");
  assert.equal(foldersSample.requestCount, 1);
  assert.equal(orphanedSample.status, "error");
  assert.equal(orphanedSample.requestCount, 1);
  assert.ok(foldersSample.durationMs >= 0);
  assert.ok(orphanedSample.durationMs >= 0);
});

test("exports a safe, complete performance report without request payloads or internal IDs", () => {
  clearPerformanceMetrics();
  const finishFailure = startGraphQLRequest("ResolveMedia");
  finishFailure(42, false, "SOURCE_UNAVAILABLE");
  recordPerformanceSample("library.load.folders", 18, "success", 1);

  const reportText = buildPerformanceMetricsReport(
    getPerformanceMetricsSnapshot(160, 80),
    "2026-12-19T00:00:00.000Z",
  );
  const report = JSON.parse(reportText);

  assert.equal(report.schemaVersion, 1);
  assert.equal(report.generatedAt, "2026-12-19T00:00:00.000Z");
  assert.equal(report.totalRequests, 1);
  assert.equal(report.failedRequests, 1);
  assert.equal(report.operations[0].operation, "ResolveMedia");
  assert.deepEqual(Object.keys(report.samples[0]), [
    "name", "durationMs", "requestCount", "status", "recordedAt",
  ]);
  assert.equal("id" in report.samples[0], false);
  assert.equal(reportText.includes("query"), false);
  assert.equal(reportText.includes("variables"), false);
  assert.equal(reportText.includes("url"), false);
  assert.equal(reportText.includes("SOURCE_UNAVAILABLE"), true);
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
  const finishFailure = startGraphQLRequest("ResolveMedia");
  clearPerformanceMetrics();

  finishRequest(12, true);
  finishFailure(21, false, "SOURCE_UNAVAILABLE");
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

test("categorizes GraphQL failures without retaining sensitive error messages", () => {
  const sourceError = Object.assign(new Error("private detail: source URL and title"), {
    name: "GraphQLError",
    code: "SOURCE_UNAVAILABLE",
    grpc: "Unavailable",
  });
  assert.equal(graphQLFailureCategory(sourceError), "SOURCE_UNAVAILABLE");

  const grpcError = Object.assign(new Error("private backend detail"), {
    name: "GraphQLError",
    grpc: "DeadlineExceeded",
  });
  assert.equal(graphQLFailureCategory(grpcError), "DEADLINEEXCEEDED");

  assert.equal(graphQLFailureCategory(new Error("GraphQL request failed: HTTP 503")), "HTTP_503");
  assert.equal(graphQLFailureCategory(new TypeError("private network detail")), "NETWORK");
  assert.equal(graphQLFailureCategory(Object.assign(new Error("private"), { name: "AbortError" })), "ABORTED");
  assert.equal(graphQLFailureCategory(new Error("private server response text")), "REQUEST_ERROR");
});

test("records safe GraphQL failure samples and respects clearing in-flight work", () => {
  clearPerformanceMetrics();
  const finishFailure = startGraphQLRequest("ResolveMedia");
  finishFailure(42, false, "SOURCE_UNAVAILABLE");

  let snapshot = getPerformanceMetricsSnapshot();
  assert.equal(snapshot.failedRequests, 1);
  assert.equal(snapshot.samples.length, 1);
  assert.equal(snapshot.samples[0].name, "graphql.failure.ResolveMedia.SOURCE_UNAVAILABLE");
  assert.equal(snapshot.samples[0].durationMs, 42);
  assert.equal(snapshot.samples[0].status, "error");

  const pendingFailure = startGraphQLRequest("LibraryEntry");
  clearPerformanceMetrics();
  pendingFailure(18, false, "INTERNAL");

  snapshot = getPerformanceMetricsSnapshot();
  assert.equal(snapshot.totalRequests, 0);
  assert.equal(snapshot.failedRequests, 0);
  assert.equal(snapshot.samples.length, 0);
});


test("exports only allowlisted extension timing events and excludes raw log fields", () => {
  const reportText = buildExtensionPerformanceReport([
    "[backend] extension_perf operation=install stage=package_lookup duration_ms=42 status=success",
    "2026/12/19 extension_perf operation=install_file stage=temporary_file_write duration_ms=17 status=success package=com.private.source path=C:\\private\\extension.apk",
    "extension_perf operation=artifact stage=cache_or_download duration_ms=3 status=cache_hit",
    "extension_perf operation=install stage=unknown_title_stage duration_ms=9 status=success",
    "extension_perf operation=unknown_package stage=package_lookup duration_ms=9 status=success",
    "extension_perf operation=install stage=package_lookup duration_ms=9 status=downloaded_private",
  ], "2026-12-19T00:00:00.000Z");

  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.source, "Tsunagu extension_perf");
  assert.equal(report.generatedAt, "2026-12-19T00:00:00.000Z");
  assert.equal(report.eventCount, 3);
  assert.deepEqual(report.entries, [
    { operation: "install", stage: "package_lookup", durationMs: 42, status: "success" },
    { operation: "install_file", stage: "temporary_file_write", durationMs: 17, status: "success" },
    { operation: "artifact", stage: "cache_or_download", durationMs: 3, status: "cache_hit" },
  ]);
  assert.equal(reportText.includes("private"), false);
  assert.equal(reportText.includes("extension.apk"), false);
  assert.equal(reportText.includes("unknown_title_stage"), false);
  assert.equal(isExtensionPerformanceEvent("extension_perf operation=install stage=package_lookup duration_ms=42 status=success"), true);
  assert.equal(isExtensionPerformanceEvent("extension_perf operation=install stage=not_allowed duration_ms=42 status=success"), false);
});

test("bounds extension timing export to the latest 500 events and returns null when empty", () => {
  const lines = Array.from({ length: 520 }, (_, index) =>
    `extension_perf operation=install stage=package_lookup duration_ms=${index} status=success`,
  );
  const reportText = buildExtensionPerformanceReport(lines);
  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.eventCount, 500);
  assert.equal(report.entries[0].durationMs, 20);
  assert.equal(report.entries[499].durationMs, 519);
  assert.equal(buildExtensionPerformanceReport(["ordinary backend output"]), null);
});


test("exports only allowlisted repository sync timings and strips unrelated log fields", () => {
  const reportText = buildBackendPerformanceReport([
    "[backend] repository_sync_perf stage=list_repositories duration_ms=2 count=8 failures=0 status=success concurrency=4",
    "repository_sync_perf stage=fetch_indexes duration_ms=1200 count=7 failures=1 status=partial concurrency=4 repo=https://private.example/index",
    "repository_sync_perf stage=apply_indexes duration_ms=90 count=7 failures=0 status=success concurrency=4",
    "repository_sync_perf stage=total duration_ms=1300 count=8 failures=1 status=partial concurrency=4",
    "repository_sync_perf stage=unknown duration_ms=3 count=1 failures=0 status=success concurrency=4",
    "repository_sync_perf stage=fetch_indexes duration_ms=-1 count=1 failures=0 status=success concurrency=4",
    "repository_sync_perf stage=fetch_indexes duration_ms=3 count=1 failures=2 status=success concurrency=4",
    "repository_sync_perf stage=fetch_indexes duration_ms=3 count=1 failures=0 status=unknown concurrency=4",
    "repository_sync_perf stage=fetch_indexes duration_ms=3 count=1 failures=0 status=success concurrency=99",
    "ordinary backend line containing repository_sync_perf but not a supported event",
    "extension_perf operation=install stage=package_lookup duration_ms=42 status=success package=private",
    "extension_perf operation=startup stage=list_installed duration_ms=4 status=success",
    "extension_perf operation=startup stage=sandbox_ensure duration_ms=900 status=success",
    "extension_perf operation=startup stage=load_extensions duration_ms=120000 status=success",
    "extension_perf operation=startup stage=persist_variants duration_ms=18 status=success",
    "extension_perf operation=startup stage=total duration_ms=120922 status=success",
    "extension_perf operation=startup stage=private duration_ms=999 status=success",
  ], "2026-12-19T00:00:00.000Z");

  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.source, "Tsunagu backend performance timings");
  assert.equal(report.generatedAt, "2026-12-19T00:00:00.000Z");
  assert.equal(report.eventCount, 10);
  assert.deepEqual(report.repositorySyncEntries, [
    { operation: "repository_sync", stage: "list_repositories", durationMs: 2, count: 8, failures: 0, status: "success", concurrency: 4 },
    { operation: "repository_sync", stage: "fetch_indexes", durationMs: 1200, count: 7, failures: 1, status: "partial", concurrency: 4 },
    { operation: "repository_sync", stage: "apply_indexes", durationMs: 90, count: 7, failures: 0, status: "success", concurrency: 4 },
    { operation: "repository_sync", stage: "total", durationMs: 1300, count: 8, failures: 1, status: "partial", concurrency: 4 },
  ]);
  assert.deepEqual(report.extensionEntries, [
    { operation: "install", stage: "package_lookup", durationMs: 42, status: "success" },
    { operation: "startup", stage: "list_installed", durationMs: 4, status: "success" },
    { operation: "startup", stage: "sandbox_ensure", durationMs: 900, status: "success" },
    { operation: "startup", stage: "load_extensions", durationMs: 120000, status: "success" },
    { operation: "startup", stage: "persist_variants", durationMs: 18, status: "success" },
    { operation: "startup", stage: "total", durationMs: 120922, status: "success" },
  ]);
  assert.equal(isBackendPerformanceEvent("repository_sync_perf stage=fetch_indexes duration_ms=12 count=2 failures=0 status=success concurrency=4"), true);
  assert.equal(isBackendPerformanceEvent("repository_sync_perf stage=private duration_ms=12 count=2 failures=0 status=success concurrency=4"), false);
  assert.equal(isBackendPerformanceEvent("extension_perf operation=startup stage=load_extensions duration_ms=12 status=success"), true);
  assert.equal(isBackendPerformanceEvent("extension_perf operation=startup stage=private duration_ms=12 status=success"), false);
  assert.equal(reportText.includes("private"), false);
  assert.equal(reportText.includes("https://"), false);
});

test("bounds repository sync timing export and returns null when no supported events exist", () => {
  const lines = Array.from({ length: 120 }, (_, index) =>
    `repository_sync_perf stage=total duration_ms=${index} count=2 failures=0 status=success concurrency=4`,
  );
  const reportText = buildBackendPerformanceReport(lines);
  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.eventCount, 100);
  assert.equal(report.repositorySyncEntries[0].durationMs, 20);
  assert.equal(report.repositorySyncEntries[99].durationMs, 119);
  assert.equal(buildBackendPerformanceReport(["ordinary backend output"]), null);
});


test("retains safe list-query failure timing when no repositories could be listed", () => {
  const reportText = buildBackendPerformanceReport([
    "repository_sync_perf stage=list_repositories duration_ms=5 count=0 failures=1 status=error concurrency=4",
    "repository_sync_perf stage=total duration_ms=5 count=0 failures=1 status=error concurrency=4",
  ]);
  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.eventCount, 2);
  assert.deepEqual(report.repositorySyncEntries, [
    { operation: "repository_sync", stage: "list_repositories", durationMs: 5, count: 0, failures: 1, status: "error", concurrency: 4 },
    { operation: "repository_sync", stage: "total", durationMs: 5, count: 0, failures: 1, status: "error", concurrency: 4 },
  ]);
});


test("adds only safe GraphQL field paths to generic failure categories", () => {
  const mediaError = Object.assign(new Error("private title, source URL and server message"), {
    name: "GraphQLError",
    errors: [{
      message: "private title, source URL and server message",
      path: ["media", "sources", 0, "chapters", "private title"],
    }],
  });
  const category = graphQLFailureCategory(mediaError);
  assert.equal(category, "REQUEST_ERROR_PATH_media_sources_chapters");
  assert.equal(category.includes("private"), false);
  assert.equal(category.includes("URL"), false);

  const noPath = Object.assign(new Error("private backend message"), {
    name: "GraphQLError",
    errors: [{ message: "private backend message" }],
  });
  assert.equal(graphQLFailureCategory(noPath), "REQUEST_ERROR");

  const invalidPath = Object.assign(new Error("private detail"), {
    name: "GraphQLError",
    errors: [{ path: ["media", "private/path", 2, { title: "private" }] }],
  });
  assert.equal(graphQLFailureCategory(invalidPath), "REQUEST_ERROR_PATH_media");

  const laterPath = Object.assign(new Error("private first error"), {
    name: "GraphQLError",
    errors: [
      { message: "private first error without a path" },
      { message: "private second error", path: ["media", "sources", 0, "chapters"] },
    ],
  });
  assert.equal(graphQLFailureCategory(laterPath), "REQUEST_ERROR_PATH_media_sources_chapters");

  // A syntactically valid GraphQL alias can still contain user-provided text.
  const aliasedField = Object.assign(new Error("private detail"), {
    name: "GraphQLError",
    errors: [{ path: ["media", "sources", 0, "PrivateSourceTitle_987", "chapters"] }],
  });
  assert.equal(graphQLFailureCategory(aliasedField), "REQUEST_ERROR_PATH_media_sources");

  const aliasedRoot = Object.assign(new Error("private detail"), {
    name: "GraphQLError",
    errors: [{ path: ["PrivateSeriesTitle_987", "chapters"] }],
  });
  assert.equal(graphQLFailureCategory(aliasedRoot), "REQUEST_ERROR");
});

test("prefers the most informative sanitized path across GraphQL errors", () => {
  const multiplePaths = Object.assign(new Error("private backend detail"), {
    name: "GraphQLError",
    errors: [
      { path: ["media"] },
      { path: ["media", "sources", 0, "chapters"] },
      { path: ["media", "sources", 0, "chapters", "PrivateAlias_123", "id"] },
    ],
  });

  assert.equal(
    graphQLFailureCategory(multiplePaths),
    "REQUEST_ERROR_PATH_media_sources_chapters",
  );
});
