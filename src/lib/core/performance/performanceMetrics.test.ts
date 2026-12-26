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
  recordReaderSeekDiagnostic,
  recordReaderChapterSelectionDiagnostic,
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

  assert.equal(report.schemaVersion, 3);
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

test("aggregates Popular, Latest and Search failures by safe source display name", () => {
  clearPerformanceMetrics();
  recordPerformanceSample("browse.popular.source:MangaDex (PT-BR)", 100, "success", 1);
  recordPerformanceSample("browse.popular.source:MangaDex (PT-BR)", 300, "error", 2);
  recordPerformanceSample("browse.source.latest:MangaBall (EN)", 220, "error", 1);
  recordPerformanceSample("browse.source.search:MangaPill (EN)", 80, "empty", 1);

  const snapshot = getPerformanceMetricsSnapshot(160, 80);
  assert.deepEqual(snapshot.browseSourceOperations, [
    {
      operation: "popular", source: "MangaDex (PT-BR)", count: 2, successes: 1, empty: 0,
      failures: 1, cancelled: 0, partial: 0, totalDurationMs: 400,
      averageDurationMs: 200, maxDurationMs: 300, lastDurationMs: 300, graphqlRequests: 3,
    },
    {
      operation: "latest", source: "MangaBall (EN)", count: 1, successes: 0, empty: 0,
      failures: 1, cancelled: 0, partial: 0, totalDurationMs: 220,
      averageDurationMs: 220, maxDurationMs: 220, lastDurationMs: 220, graphqlRequests: 1,
    },
    {
      operation: "search", source: "MangaPill (EN)", count: 1, successes: 0, empty: 1,
      failures: 0, cancelled: 0, partial: 0, totalDurationMs: 80,
      averageDurationMs: 80, maxDurationMs: 80, lastDurationMs: 80, graphqlRequests: 1,
    },
  ]);
});

test("does not export URL-like source display names in diagnostics", () => {
  clearPerformanceMetrics();
  recordPerformanceSample("browse.source.search:https://private.example/path", 25, "error", 1);
  const reportText = buildPerformanceMetricsReport(
    getPerformanceMetricsSnapshot(160, 80),
    "2026-12-26T00:00:00.000Z",
  );
  const report = JSON.parse(reportText);
  assert.equal(report.browseSourceOperations[0].source, "Other source");
  assert.equal(reportText.includes("private.example"), false);
  assert.equal(reportText.includes("/path"), false);
  assert.equal(report.samples[0].name, "browse.search.source:Other source");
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
  assert.equal(snapshot.browseSourceOperations.length, 0);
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
  assert.equal(report.schemaVersion, 2);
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




test("exports only anonymous local-source scan timing and counters", () => {
  const reportText = buildBackendPerformanceReport([
    "local_source_scan_perf status=success duration_ms=6497 titles_checked=85 titles_skipped_unchanged=50 chapter_entries_checked=1213 media_touched=35 chapters_added=4 files_linked=12 rows_pruned=1 ingest_ms=5100 prune_ms=1300 title_stamp_ms=2200 chapter_ingest_ms=1700 tx_begin_ms=40 tx_body_ms=1550 tx_commit_ms=80 prune_stamp_paths=4 prune_stamp_deleted=1 prune_manga_rows=12 prune_novel_rows=3 prune_episode_rows=2 prune_db_read_ms=15 prune_fs_check_ms=45 prune_db_write_ms=2 local_path=/private/media",
    "local_source_scan_perf status=error duration_ms=120 titles_checked=3 titles_skipped_unchanged=0 chapter_entries_checked=12 media_touched=2 chapters_added=1 files_linked=5 rows_pruned=0 error=private",
    "local_source_scan_perf status=private duration_ms=12 titles_checked=1 titles_skipped_unchanged=0 chapter_entries_checked=1 media_touched=1 chapters_added=1 files_linked=1 rows_pruned=0",
    "local_source_scan_perf status=success duration_ms=-1 titles_checked=1 titles_skipped_unchanged=0 chapter_entries_checked=1 media_touched=1 chapters_added=1 files_linked=1 rows_pruned=0",
    "local_source_scan_perf status=success duration_ms=12 titles_checked=1 titles_skipped_unchanged=2 chapter_entries_checked=1 media_touched=1 chapters_added=1 files_linked=1 rows_pruned=0",
  ], "2026-12-24T00:00:00.000Z");

  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.eventCount, 2);
  assert.deepEqual(report.localSourceScanEntries, [
    {
      status: "success", durationMs: 6497, titlesChecked: 85, titlesSkippedUnchanged: 50,
      chapterEntriesChecked: 1213, mediaTouched: 35, chaptersAdded: 4, filesLinked: 12, rowsPruned: 1,
      ingestMs: 5100, pruneMs: 1300, titleStampMs: 2200, chapterIngestMs: 1700,
      txBeginMs: 40, txBodyMs: 1550, txCommitMs: 80,
      pruneStampPaths: 4, pruneStampDeleted: 1, pruneMangaRows: 12,
      pruneNovelRows: 3, pruneEpisodeRows: 2, pruneDbReadMs: 15,
      pruneFsCheckMs: 45, pruneDbWriteMs: 2,
    },
    {
      status: "error", durationMs: 120, titlesChecked: 3, titlesSkippedUnchanged: 0,
      chapterEntriesChecked: 12, mediaTouched: 2, chaptersAdded: 1, filesLinked: 5, rowsPruned: 0,
      ingestMs: 0, pruneMs: 0, titleStampMs: 0, chapterIngestMs: 0,
      txBeginMs: 0, txBodyMs: 0, txCommitMs: 0,
      pruneStampPaths: 0, pruneStampDeleted: 0, pruneMangaRows: 0,
      pruneNovelRows: 0, pruneEpisodeRows: 0, pruneDbReadMs: 0,
      pruneFsCheckMs: 0, pruneDbWriteMs: 0,
    },
  ]);
  assert.equal(isBackendPerformanceEvent("local_source_scan_perf status=success duration_ms=1 titles_checked=1 titles_skipped_unchanged=0 chapter_entries_checked=1 media_touched=1 chapters_added=0 files_linked=0 rows_pruned=0"), true);
  assert.equal(isBackendPerformanceEvent("local_source_scan_perf status=success duration_ms=1 titles_checked=1 titles_skipped_unchanged=0 chapter_entries_checked=1 media_touched=1 chapters_added=0 files_linked=0 rows_pruned=0 ingest_ms=1 prune_ms=0 title_stamp_ms=1 chapter_ingest_ms=0 tx_begin_ms=0 tx_body_ms=0 tx_commit_ms=0"), true);
  assert.equal(isBackendPerformanceEvent("local_source_scan_perf status=success duration_ms=1 titles_checked=1 titles_skipped_unchanged=0 chapter_entries_checked=1 media_touched=1 chapters_added=0 files_linked=0 rows_pruned=0 ingest_ms=1 prune_ms=0 title_stamp_ms=1 chapter_ingest_ms=0 tx_begin_ms=0 tx_body_ms=0 tx_commit_ms=0 prune_stamp_paths=0 prune_stamp_deleted=0 prune_manga_rows=0 prune_novel_rows=0 prune_episode_rows=0 prune_db_read_ms=0 prune_fs_check_ms=0 prune_db_write_ms=0"), true);
  assert.equal(isBackendPerformanceEvent("local_source_scan_perf status=success duration_ms=1 titles_checked=1 titles_skipped_unchanged=2 chapter_entries_checked=1 media_touched=1 chapters_added=0 files_linked=0 rows_pruned=0"), false);
  assert.equal(reportText.includes("/private/media"), false);
  assert.equal(reportText.includes("error=private"), false);
});

test("exports only allowlisted SQLite, Library and GraphQL timing fields", () => {
  const reportText = buildBackendPerformanceReport([
    "2026/12/21 sqlite_tx_perf subsystem=mokusync operation=compact status=success mutex_wait_ms=0 begin_ms=0 body_ms=19191 commit_ms=72 total_ms=19264",
    "sqlite_tx_perf subsystem=sync operation=syncSourceChapters source_id=123456 summaries=64 status=begin_error begin_ms=5000 body_ms=0 commit_ms=0 total_ms=5000",
    "sqlite_tx_perf subsystem=titles operation=ForSources status=success begin_ms=20 body_ms=30 commit_ms=40 total_ms=100",
    "sqlite_tx_perf subsystem=private_table operation=private status=success mutex_wait_ms=0 begin_ms=0 body_ms=0 commit_ms=0 total_ms=0",
    "sqlite_capture_batch_perf rows=128 ops=160 duration_ms=101 status=success",
    "sqlite_capture_batch_perf rows=129 ops=64 duration_ms=101 status=success",
    "library_sql_perf status=success total_ms=17989 count_ms=945 id_page_ms=0 hydrate_ms=17041 total=455 selected=455 returned=455 offset=0 limit=500 sort=added_at filters=1",
    "library_sql_perf status=success total_ms=12 count_ms=2 id_page_ms=1 hydrate_ms=9 total=455 selected=48 returned=48 offset=0 limit=48 sort=added_at filters=1 title=private",
    "library_sql_perf status=success total_ms=12 count_ms=2 id_page_ms=1 hydrate_ms=9 total=455 selected=48 returned=48 offset=0 limit=48 sort=private filters=1",
    "graphql_loader_perf operation=Library loader=LibraryChapterMetricsByMedia keys=455 status=success duration_ms=75",
    "graphql_loader_perf operation=RescanLocalMedia loader=LibraryChapterMetricsByMedia keys=85 status=success duration_ms=18",
    "graphql_loader_perf operation=Library loader=privateSource keys=455 status=success duration_ms=75",
    "graphql_operation_perf operation=Library duration_ms=18000 status=success errors=0 db_open=16 db_in_use=2 db_idle=14 db_wait_count_window=1 db_wait_ms_window=800",
    "graphql_operation_perf operation=PrivateTitle duration_ms=18000 status=success errors=0 db_open=16 db_in_use=2 db_idle=14 db_wait_count_window=1 db_wait_ms_window=800",
    "ordinary backend output sqlite_tx_perf operation=compact",
  ], "2026-12-22T00:00:00.000Z");

  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.schemaVersion, 2);
  assert.equal(report.source, "Tsunagu backend performance timings");
  assert.equal(report.generatedAt, "2026-12-22T00:00:00.000Z");
  assert.equal(report.eventCount, 9);
  assert.deepEqual(report.sqliteTransactionEntries, [
    {
      subsystem: "mokusync", operation: "compact", status: "success",
      mutexWaitMs: 0, summaryCount: null, beginMs: 0, bodyMs: 19191, commitMs: 72, totalMs: 19264,
    },
    {
      subsystem: "sync", operation: "syncSourceChapters", status: "begin_error",
      mutexWaitMs: null, summaryCount: 64, beginMs: 5000, bodyMs: 0, commitMs: 0, totalMs: 5000,
    },
    {
      subsystem: "titles", operation: "ForSources", status: "success",
      mutexWaitMs: null, summaryCount: null, beginMs: 20, bodyMs: 30, commitMs: 40, totalMs: 100,
    },
  ]);
  assert.deepEqual(report.sqliteCaptureBatchEntries, [
    { rows: 128, ops: 160, durationMs: 101, status: "success" },
  ]);
  assert.deepEqual(report.libraryQueryEntries, [
    {
      status: "success", totalMs: 17989, countMs: 945, idPageMs: 0, hydrateMs: 17041,
      total: 455, selected: 455, returned: 455, offset: 0, limit: 500, sort: "added_at", filters: 1,
    },
    {
      status: "success", totalMs: 12, countMs: 2, idPageMs: 1, hydrateMs: 9,
      total: 455, selected: 48, returned: 48, offset: 0, limit: 48, sort: "added_at", filters: 1,
    },
  ]);
  assert.deepEqual(report.graphqlLoaderEntries, [
    { operation: "Library", loader: "LibraryChapterMetricsByMedia", keys: 455, status: "success", durationMs: 75 },
    { operation: "RescanLocalMedia", loader: "LibraryChapterMetricsByMedia", keys: 85, status: "success", durationMs: 18 },
  ]);
  assert.deepEqual(report.graphqlOperationEntries, [
    {
      operation: "Library", durationMs: 18000, status: "success", errors: 0,
      dbOpen: 16, dbInUse: 2, dbIdle: 14, dbWaitCountWindow: 1, dbWaitMsWindow: 800,
    },
  ]);
  assert.equal(reportText.includes("source_id"), false);
  assert.equal(reportText.includes("123456"), false);
  assert.equal(reportText.includes("private"), false);
  assert.equal(reportText.includes("title="), false);
  assert.equal(reportText.includes("ordinary backend output"), false);
  assert.equal(reportText.includes("2026/12/21"), false);

  assert.equal(isBackendPerformanceEvent("library_sql_perf status=success total_ms=12 count_ms=2 id_page_ms=1 hydrate_ms=9 total=455 selected=48 returned=48 offset=0 limit=48 sort=added_at filters=1"), true);
  assert.equal(isBackendPerformanceEvent("sqlite_tx_perf subsystem=mokusync operation=compact status=success mutex_wait_ms=0 begin_ms=0 body_ms=1 commit_ms=0 total_ms=1"), true);
  assert.equal(isBackendPerformanceEvent("graphql_loader_perf operation=Library loader=LibraryChapterMetricsByMedia keys=12 status=success duration_ms=2"), true);
  assert.equal(isBackendPerformanceEvent("graphql_loader_perf operation=RescanLocalMedia loader=LibraryChapterMetricsByMedia keys=12 status=success duration_ms=2"), true);
  assert.equal(isBackendPerformanceEvent("graphql_loader_perf operation=PrivateRescan loader=LibraryChapterMetricsByMedia keys=12 status=success duration_ms=2"), false);
  assert.equal(isBackendPerformanceEvent("graphql_operation_perf operation=Library duration_ms=2 status=success errors=0 db_open=1 db_in_use=0 db_idle=1 db_wait_count_window=0 db_wait_ms_window=0"), true);
});



test("accepts RescanLocalMedia operation, mutation field and DataLoader timings", () => {
  const reportText = buildBackendPerformanceReport([
    "graphql_operation_perf operation=RescanLocalMedia duration_ms=6497 status=success errors=0 db_open=8 db_in_use=2 db_idle=6 db_wait_count_window=0 db_wait_ms_window=0",
    "graphql_field_perf operation=RescanLocalMedia field=Mutation.rescanLocalMedia calls=1 total_ms=6497 max_ms=6497 failures=0",
    "graphql_loader_perf operation=RescanLocalMedia loader=LibraryChapterMetricsByMedia keys=85 status=success duration_ms=18",
  ], "2026-12-24T00:00:00.000Z");

  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.eventCount, 3);
  assert.deepEqual(report.graphqlOperationEntries, [{
    operation: "RescanLocalMedia", durationMs: 6497, status: "success", errors: 0,
    dbOpen: 8, dbInUse: 2, dbIdle: 6, dbWaitCountWindow: 0, dbWaitMsWindow: 0,
  }]);
  assert.deepEqual(report.graphqlFieldEntries, [{
    operation: "RescanLocalMedia", field: "Mutation.rescanLocalMedia",
    calls: 1, totalMs: 6497, maxMs: 6497, failures: 0,
  }]);
  assert.deepEqual(report.graphqlLoaderEntries, [{
    operation: "RescanLocalMedia", loader: "LibraryChapterMetricsByMedia",
    keys: 85, status: "success", durationMs: 18,
  }]);
});

test("accepts real SQLite subsystem formats and only schema-backed GraphQL field timings", () => {
  const reportText = buildBackendPerformanceReport([
    "sqlite_tx_perf subsystem=sync operation=syncSourceChapters source_id=380 summaries=1213 status=success begin_ms=0 body_ms=160 commit_ms=1 total_ms=161",
    "sqlite_tx_perf subsystem=titles operation=ForSources status=success begin_ms=0 body_ms=9 commit_ms=99 total_ms=108",
    "sqlite_tx_perf subsystem=mokusync operation=compact status=success mutex_wait_ms=7 begin_ms=2 body_ms=300 commit_ms=4 total_ms=313",
    "sqlite_capture_batch_perf rows=128 ops=170 duration_ms=121 status=success",
    "graphql_field_perf operation=Library field=Media.chapterCount calls=455 total_ms=900 max_ms=255 failures=0",
    "graphql_field_perf operation=Library field=Media.PrivateSeriesTitle_987 calls=1 total_ms=900 max_ms=900 failures=0",
    "graphql_field_perf operation=PrivateOperation field=Media.chapterCount calls=1 total_ms=900 max_ms=900 failures=0",
  ], "2026-12-22T00:00:00.000Z");

  assert.ok(reportText);
  const report = JSON.parse(reportText);
  assert.equal(report.schemaVersion, 2);
  assert.equal(report.eventCount, 5);
  assert.deepEqual(report.sqliteTransactionEntries, [
    {
      subsystem: "sync", operation: "syncSourceChapters", status: "success",
      mutexWaitMs: null, summaryCount: 1213, beginMs: 0, bodyMs: 160, commitMs: 1, totalMs: 161,
    },
    {
      subsystem: "titles", operation: "ForSources", status: "success",
      mutexWaitMs: null, summaryCount: null, beginMs: 0, bodyMs: 9, commitMs: 99, totalMs: 108,
    },
    {
      subsystem: "mokusync", operation: "compact", status: "success",
      mutexWaitMs: 7, summaryCount: null, beginMs: 2, bodyMs: 300, commitMs: 4, totalMs: 313,
    },
  ]);
  assert.deepEqual(report.sqliteCaptureBatchEntries, [
    { rows: 128, ops: 170, durationMs: 121, status: "success" },
  ]);
  assert.deepEqual(report.graphqlFieldEntries, [
    {
      operation: "Library", field: "Media.chapterCount", calls: 455,
      totalMs: 900, maxMs: 255, failures: 0,
    },
  ]);
  assert.equal(reportText.includes("source_id"), false);
  assert.equal(reportText.includes("380"), false);
  assert.equal(reportText.includes("PrivateSeriesTitle"), false);
  assert.equal(reportText.includes("PrivateOperation"), false);
  assert.equal(isBackendPerformanceEvent("graphql_field_perf operation=Library field=Media.chapterCount calls=1 total_ms=300 max_ms=300 failures=0"), true);
  assert.equal(isBackendPerformanceEvent("graphql_field_perf operation=Library field=Media.PrivateAlias calls=1 total_ms=300 max_ms=300 failures=0"), false);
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


test("exports bounded reader seek and chapter selection diagnostics without identifiers", () => {
  clearPerformanceMetrics();
  recordReaderSeekDiagnostic({
    style: "double", input: "pointer", pointerType: "mouse",
    rtl: true, offset: true, startSlot: 9, releaseSlot: 17, hoveredSlot: 16,
    selectedSlot: 17, targetPage: 34, targetFlatIndex: null,
    pageBefore: 20, pageAfter: 34, pageCount: 46, spreadCount: 24,
    loading: false, contextValid: true, outcome: "applied",
  });
  recordReaderChapterSelectionDiagnostic({
    visibleIndex: 12, listIndex: 12, currentIndex: 0,
    chapterCount: 36, chapterNumber: 13, sourceOrder: 12,
  });

  const reportText = buildPerformanceMetricsReport(
    getPerformanceMetricsSnapshot(160, 80),
    "2026-12-22T00:00:00.000Z",
  );
  const report = JSON.parse(reportText);
  assert.equal(report.readerInteractions.length, 2);
  assert.equal(report.readerInteractions[0].kind, "chapter_selection");
  assert.equal(report.readerInteractions[0].visibleIndex, 12);
  assert.equal(report.readerInteractions[0].chapterCount, 36);
  assert.equal(report.readerInteractions[1].kind, "seek");
  assert.equal(report.readerInteractions[1].startSlot, 9);
  assert.equal(report.readerInteractions[1].releaseSlot, 17);
  assert.equal(report.readerInteractions[1].targetPage, 34);
  assert.equal(report.readerInteractions[1].pageAfter, 34);
  assert.equal(reportText.includes("chapterId"), false);
  assert.equal(reportText.includes("mediaId"), false);
  assert.equal(reportText.includes("source_id"), false);
  assert.equal(reportText.includes("PrivateTitle"), false);
});

test("reader interaction diagnostics are bounded and cleared with performance measurements", () => {
  clearPerformanceMetrics();
  for (let index = 0; index < 130; index++) {
    recordReaderSeekDiagnostic({
      style: "single", input: "pointer", pointerType: "mouse",
      rtl: false, offset: false, startSlot: index + 1, releaseSlot: index + 1,
      hoveredSlot: index + 1, selectedSlot: index + 1, targetPage: index + 1,
      targetFlatIndex: null, pageBefore: index, pageAfter: index + 1,
      pageCount: 200, spreadCount: 0, loading: false, contextValid: true,
      outcome: "applied",
    });
  }
  let snapshot = getPerformanceMetricsSnapshot();
  assert.equal(snapshot.readerInteractions.length, 120);
  assert.equal(snapshot.readerInteractions[0].kind, "seek");
  if (snapshot.readerInteractions[0].kind === "seek") {
    assert.equal(snapshot.readerInteractions[0].selectedSlot, 130);
  }
  clearPerformanceMetrics();
  snapshot = getPerformanceMetricsSnapshot();
  assert.equal(snapshot.readerInteractions.length, 0);
});
