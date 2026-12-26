export type PerformanceSampleStatus =
  | "success"
  | "error"
  | "cancelled"
  | "empty"
  | "partial"
  | "cache_hit";

export interface PerformanceSample {
  id: number;
  name: string;
  durationMs: number;
  requestCount: number;
  status: PerformanceSampleStatus;
  recordedAt: number;
}

export interface GraphQLRequestSummary {
  operation: string;
  count: number;
  failures: number;
  totalDurationMs: number;
  averageDurationMs: number;
  maxDurationMs: number;
  lastDurationMs: number;
}

export type ReaderSeekStyle = "single" | "double" | "longstrip";
export type ReaderSeekOutcome =
  | "applied" | "cancelled" | "loading" | "stale_context" | "no_target"
  | "invalid_slot" | "invalid_strip_target" | "same_slot" | "mapping_mismatch";

export interface ReaderSeekDiagnostic {
  kind: "seek";
  style: ReaderSeekStyle;
  input: "pointer" | "keyboard";
  pointerType: "mouse" | "touch" | "pen" | "keyboard" | "unknown";
  rtl: boolean;
  offset: boolean;
  startSlot: number | null;
  releaseSlot: number | null;
  hoveredSlot: number | null;
  selectedSlot: number | null;
  targetPage: number | null;
  targetFlatIndex: number | null;
  pageBefore: number;
  pageAfter: number;
  pageCount: number;
  spreadCount: number;
  loading: boolean;
  contextValid: boolean;
  outcome: ReaderSeekOutcome;
  recordedAt: number;
}

export interface ReaderChapterSelectionDiagnostic {
  kind: "chapter_selection";
  visibleIndex: number | null;
  listIndex: number | null;
  currentIndex: number | null;
  chapterCount: number;
  chapterNumber: number | null;
  sourceOrder: number | null;
  recordedAt: number;
}

export type ReaderInteractionDiagnostic = ReaderSeekDiagnostic | ReaderChapterSelectionDiagnostic;

export type BrowseSourceOperation = "popular" | "latest" | "search";

export interface BrowseSourcePerformanceSummary {
  operation: BrowseSourceOperation;
  source: string;
  count: number;
  successes: number;
  empty: number;
  failures: number;
  cancelled: number;
  partial: number;
  totalDurationMs: number;
  averageDurationMs: number;
  maxDurationMs: number;
  lastDurationMs: number;
  graphqlRequests: number;
}

export interface PerformanceMetricsSnapshot {
  totalRequests: number;
  failedRequests: number;
  operations: GraphQLRequestSummary[];
  browseSourceOperations: BrowseSourcePerformanceSummary[];
  samples: PerformanceSample[];
  readerInteractions: ReaderInteractionDiagnostic[];
}

type MutableRequestSummary = Omit<GraphQLRequestSummary, "averageDurationMs">;
type MutableBrowseSourceSummary = Omit<BrowseSourcePerformanceSummary, "averageDurationMs">;

const MAX_SAMPLES = 160;
const MAX_OPERATIONS = 80;
const MAX_BROWSE_SOURCE_ENTRIES = 120;
const MAX_EXTENSION_PERFORMANCE_ENTRIES = 500;
const MAX_REPOSITORY_SYNC_PERFORMANCE_ENTRIES = 100;
const EXTENSION_PERFORMANCE_STAGES: Record<string, readonly string[]> = {
  install: [
    "package_lock_wait", "package_lookup", "artifact_select", "artifact_download_or_cache",
    "database_mark_installed", "download_and_register", "sandbox_ensure", "sandbox_load",
    "persist_variants", "catalog_notify",
  ],
  update: [
    "package_lock_wait", "package_lookup", "artifact_select", "artifact_download_or_cache",
    "database_mark_updated", "sandbox_ensure", "download_and_register", "sandbox_unload",
    "sandbox_load", "persist_variants",
  ],
  uninstall: ["sandbox_ensure", "sandbox_unload", "database_uninstall"],
  install_external: ["temp_path_create", "external_download", "sandbox_ensure", "download_and_register"],
  sideload: ["sandbox_inspect_file", "repository_lookup", "database_upsert", "database_mark_installed"],
  artifact: ["cache_or_download"],
  install_file: ["multipart_parse", "temp_path_create", "temporary_file_write", "sandbox_ensure", "sideload_register"],
  startup: ["list_installed", "sandbox_ensure", "load_extensions", "persist_variants", "total"],
};
const EXTENSION_PERFORMANCE_STATUSES = new Set(["success", "error", "cache_hit", "downloaded"]);
const samples: PerformanceSample[] = [];
const readerInteractions: ReaderInteractionDiagnostic[] = [];
const MAX_READER_INTERACTIONS = 120;
const requests = new Map<string, MutableRequestSummary>();
const browseSourceRequests = new Map<string, MutableBrowseSourceSummary>();
let nextSampleId = 1;
let totalRequests = 0;
let failedRequests = 0;
let performanceGeneration = 0;

/** Uses a monotonic clock when the runtime provides one. */
export function performanceNow(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/** Returns the GraphQL operation name only when the document declares one. */
export function graphQLRequestOperationName(query: string): string | undefined {
  const match = /\b(query|mutation|subscription)\s+([_A-Za-z][_0-9A-Za-z]*)/.exec(query);
  return match ? match[2].slice(0, 80) : undefined;
}

/** Extracts only a safe GraphQL operation label for local performance metrics. */
export function graphQLOperationName(query: string): string {
  const named = graphQLRequestOperationName(query);
  if (named) return named;
  const anonymous = /\b(query|mutation|subscription)\b/.exec(query);
  return anonymous ? `anonymous-${anonymous[1]}` : "unknown";
}

// Only stable GraphQL schema fields are safe to include in diagnostic categories.
// GraphQL aliases are arbitrary identifiers, so a character-pattern check alone can leak
// user-provided text when a client constructs an alias dynamically.
const SAFE_GRAPHQL_FAILURE_PATH_FIELDS = new Set([
  "about", "active", "addedAt", "artist", "author", "available", "bookmarkedCount",
  "chapter", "chapterCount", "chapters", "chaptersSyncedAt", "completed", "coverUrl",
  "description", "detailsFetchedAt", "download", "downloaded", "downloadedCount",
  "downloadFolderPath", "durationSeconds", "externalId", "extensionId", "extensionIconUrl",
  "extensionLang", "extensionName", "extensionRemovedAt", "folders", "genres", "id",
  "inLibrary", "latestChapter", "library", "localSourceSearch", "malId", "malUrl",
  "media", "mediaId", "metadata", "nextUnreadChapter", "number", "pages", "pageCount",
  "pdfSource", "popularManga", "positionSeconds", "progress", "readingProgress",
  "resolveMedia", "search", "source", "sourceId", "sourceName", "sources", "status",
  "syncChapters", "tags", "thumbnailUrl", "title", "trackLinks", "unreadCount",
  "updatedAt", "uploadedAt", "url",
]);

/**
 * Extracts only known GraphQL schema field names from an error path.
 * Numeric list indices are skipped. Unknown fields and aliases stop the path so arbitrary
 * identifiers never enter the diagnostic report.
 */
function safeGraphQLFailurePath(error: Error): string | null {
  const detail = error as Error & { errors?: unknown[] };
  const errors = Array.isArray(detail.errors) ? detail.errors.slice(0, 10) : [];
  let bestFields: string[] = [];

  // A response can contain multiple GraphQL errors with different path depths.
  // Prefer the most informative sanitized path, not merely the first error with a path.
  for (const candidate of errors) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) continue;

    const path = (candidate as { path?: unknown }).path;
    if (!Array.isArray(path)) continue;
    const fields: string[] = [];
    for (const part of path) {
      if (typeof part === "number") continue;
      if (typeof part !== "string" || !SAFE_GRAPHQL_FAILURE_PATH_FIELDS.has(part)) break;
      fields.push(part);
      if (fields.length >= 5) break;
    }
    if (fields.length > bestFields.length) bestFields = fields;
  }

  return bestFields.length > 0 ? bestFields.join("_").slice(0, 120) : null;
}

function parseBrowseSourceSample(name: string): { operation: BrowseSourceOperation; source: string } | null {
  const popular = /^browse\.popular\.source:(.*)$/i.exec(name);
  const sourceBrowse = /^browse\.source\.(popular|latest|search):(.*)$/i.exec(name);
  const operation = popular ? "popular" : (sourceBrowse?.[1]?.toLowerCase() as BrowseSourceOperation | undefined);
  if (!operation) return null;

  const rawSource = (popular?.[1] ?? sourceBrowse?.[2] ?? "").trim();
  // Source display names come from extension metadata. Never export URLs, paths,
  // or arbitrary delimiter-heavy values in a shareable diagnostics report.
  if (!rawSource || /:\/\/|[\/\\:@?#=]/.test(rawSource) || /https?|www\./i.test(rawSource)) {
    return { operation, source: "Other source" };
  }
  const safeSource = rawSource
    .replace(/[^a-zA-Z0-9 _().&+-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 64);
  return { operation, source: safeSource || "Other source" };
}

function recordBrowseSourceSample(
  source: { operation: BrowseSourceOperation; source: string },
  durationMs: number,
  status: PerformanceSampleStatus,
  requestCount: number,
): string {
  const key = source.operation + "\u0000" + source.source;
  let current = browseSourceRequests.get(key);
  if (!current) {
    if (browseSourceRequests.size >= MAX_BROWSE_SOURCE_ENTRIES) {
      const oldest = browseSourceRequests.keys().next().value;
      if (oldest) browseSourceRequests.delete(oldest);
    }
    current = {
      operation: source.operation,
      source: source.source,
      count: 0,
      successes: 0,
      empty: 0,
      failures: 0,
      cancelled: 0,
      partial: 0,
      totalDurationMs: 0,
      maxDurationMs: 0,
      lastDurationMs: 0,
      graphqlRequests: 0,
    };
  }
  current.count++;
  if (status === "success") current.successes++;
  else if (status === "empty") current.empty++;
  else if (status === "error") current.failures++;
  else if (status === "cancelled") current.cancelled++;
  else if (status === "partial") current.partial++;
  current.totalDurationMs += durationMs;
  current.maxDurationMs = Math.max(current.maxDurationMs, durationMs);
  current.lastDurationMs = durationMs;
  current.graphqlRequests += requestCount;
  browseSourceRequests.set(key, current);
  return "browse." + source.operation + ".source:" + source.source;
}

function recordCompletedGraphQLRequest(
  name: string,
  durationMs: number,
  succeeded: boolean,
): void {
  const duration = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
  if (!succeeded) failedRequests++;

  let current = requests.get(name);
  if (!current) {
    if (requests.size >= MAX_OPERATIONS) {
      const oldest = requests.keys().next().value;
      if (oldest) requests.delete(oldest);
    }
    current = {
      operation: name,
      count: 0,
      failures: 0,
      totalDurationMs: 0,
      maxDurationMs: 0,
      lastDurationMs: 0,
    };
  }

  current.count++;
  if (!succeeded) current.failures++;
  current.totalDurationMs += duration;
  current.maxDurationMs = Math.max(current.maxDurationMs, duration);
  current.lastDurationMs = duration;
  requests.set(name, current);
}

/**
 * Returns a low-sensitivity GraphQL failure category for local diagnostics.
 * Never returns an exception message, variable, URL, or server response text.
 */
export function graphQLFailureCategory(error: unknown): string {
  if (!(error instanceof Error)) return "UNKNOWN";
  if (error.name === "AbortError") return "ABORTED";
  if (error.name === "AuthRequiredError") return "AUTH_REQUIRED";

  const detail = error as Error & { code?: unknown; grpc?: unknown };
  const allowedCodes = new Set([
    "SOURCE_CLOUDFLARE",
    "SOURCE_NOT_FOUND",
    "SOURCE_UNAVAILABLE",
    "SOURCE_RATE_LIMITED",
    "SOURCE_NETWORK",
    "SOURCE_PARSE",
    "INTERNAL",
    "INTERNAL_SERVER_ERROR",
    "GRAPHQL_VALIDATION_FAILED",
    "BAD_USER_INPUT",
    "UNAUTHENTICATED",
    "FORBIDDEN",
  ]);
  if (typeof detail.code === "string" && allowedCodes.has(detail.code)) return detail.code;

  const allowedGrpc = new Set([
    "DeadlineExceeded",
    "Canceled",
    "Unavailable",
    "NotFound",
    "ResourceExhausted",
    "FailedPrecondition",
    "DataLoss",
    "Unauthenticated",
    "Internal",
    "Unknown",
  ]);
  if (typeof detail.grpc === "string" && allowedGrpc.has(detail.grpc)) return detail.grpc.toUpperCase();

  const httpStatus = /^GraphQL request failed: HTTP (\d{3})$/.exec(error.message);
  if (httpStatus) return `HTTP_${httpStatus[1]}`;
  if (error.message === "GraphQL request failed: the server sent no JSON") return "INVALID_RESPONSE";
  if (error instanceof TypeError) return "NETWORK";
  const fieldPath = safeGraphQLFailurePath(error);
  return fieldPath ? `REQUEST_ERROR_PATH_${fieldPath}` : "REQUEST_ERROR";
}

/** Counts a request when it starts, so a workflow span captures it even if it finishes later. */
export function startGraphQLRequest(
  operation: string,
): (durationMs: number, succeeded: boolean, failureCategory?: string) => void {
  const name = operation.trim().slice(0, 80) || "unknown";
  const generationAtStart = performanceGeneration;
  totalRequests++;
  let finished = false;

  return (durationMs, succeeded, failureCategory) => {
    if (finished) return;
    finished = true;
    if (generationAtStart !== performanceGeneration) return;
    recordCompletedGraphQLRequest(name, durationMs, succeeded);
    if (!succeeded && failureCategory) {
      recordPerformanceSample(
        `graphql.failure.${name}.${failureCategory}`.slice(0, 100),
        durationMs,
        failureCategory === "ABORTED" ? "cancelled" : "error",
      );
    }
  };
}

/** Convenience recorder for unit tests or already-completed request adapters. */
export function recordGraphQLRequest(
  operation: string,
  durationMs: number,
  succeeded: boolean,
  generation = performanceGeneration,
): void {
  if (generation !== performanceGeneration) return;
  startGraphQLRequest(operation)(durationMs, succeeded);
}

/** Records one bounded, local-only performance sample. */
export function recordPerformanceSample(
  name: string,
  durationMs: number,
  status: PerformanceSampleStatus = "success",
  requestCount = 0,
): void {
  const duration = Number.isFinite(durationMs) ? Math.max(0, durationMs) : 0;
  const safeRequestCount = Math.max(0, Math.floor(requestCount));
  const sourceSample = parseBrowseSourceSample(name);
  const safeName = sourceSample
    ? recordBrowseSourceSample(sourceSample, duration, status, safeRequestCount)
    : (name.trim().slice(0, 100) || "unnamed");
  samples.push({
    id: nextSampleId++,
    name: safeName,
    durationMs: duration,
    requestCount: safeRequestCount,
    status,
    recordedAt: Date.now(),
  });
  if (samples.length > MAX_SAMPLES) samples.splice(0, samples.length - MAX_SAMPLES);
}

/**
 * Starts a named phase. Finishing is idempotent and also captures the number of
 * GraphQL requests made during the phase's measurement window.
 */
export function startPerformanceSpan(
  name: string,
): (status?: PerformanceSampleStatus) => void {
  const startedAt = performanceNow();
  const requestCountAtStart = totalRequests;
  const generationAtStart = performanceGeneration;
  let finished = false;

  return (status: PerformanceSampleStatus = "success") => {
    if (finished) return;
    finished = true;
    if (generationAtStart !== performanceGeneration) return;
    recordPerformanceSample(
      name,
      performanceNow() - startedAt,
      status,
      totalRequests - requestCountAtStart,
    );
  };
}

/** Measures one asynchronous phase and records success or failure without retaining its error payload. */
export async function measurePerformanceAsync<T>(
  name: string,
  operation: () => Promise<T>,
): Promise<T> {
  const finish = startPerformanceSpan(name);
  try {
    const result = await operation();
    finish("success");
    return result;
  } catch (error) {
    finish("error");
    throw error;
  }
}

/**
 * Serializes only the low-sensitivity fields needed to compare a test session.
 * GraphQL payloads, variables, URLs, exception messages and library data are never included.
 */
export function buildPerformanceMetricsReport(
  snapshot: PerformanceMetricsSnapshot,
  generatedAt = new Date().toISOString(),
): string {
  return JSON.stringify({
    schemaVersion: 3,
    generatedAt,
    totalRequests: snapshot.totalRequests,
    failedRequests: snapshot.failedRequests,
    operations: snapshot.operations.map((item) => ({
      operation: item.operation,
      count: item.count,
      failures: item.failures,
      averageDurationMs: item.averageDurationMs,
      maxDurationMs: item.maxDurationMs,
      lastDurationMs: item.lastDurationMs,
    })),
    browseSourceOperations: snapshot.browseSourceOperations,
    samples: snapshot.samples.map((sample) => ({
      name: sample.name,
      durationMs: sample.durationMs,
      requestCount: sample.requestCount,
      status: sample.status,
      recordedAt: sample.recordedAt,
    })),
    readerInteractions: snapshot.readerInteractions.slice(-MAX_READER_INTERACTIONS),
  }, null, 2);
}


interface ExtensionPerformanceEntry {
  operation: string;
  stage: string;
  durationMs: number;
  status: string;
}

/** Parses only known Tsunagu extension timing events; arbitrary log fields are ignored. */
function parseExtensionPerformanceEvent(line: string): ExtensionPerformanceEntry | null {
  const match = /(?:^|\s)extension_perf operation=([a-z][a-z0-9_]*) stage=([a-z][a-z0-9_]*) duration_ms=(\d{1,12}) status=([a-z_]+)(?:\s|$)/.exec(line);
  if (!match) return null;
  const [, operation, stage, durationText, status] = match;
  if (!operation || !stage || !durationText || !status) return null;
  if (!EXTENSION_PERFORMANCE_STAGES[operation]?.includes(stage)) return null;
  if (!EXTENSION_PERFORMANCE_STATUSES.has(status)) return null;
  const durationMs = Number(durationText);
  if (!Number.isSafeInteger(durationMs) || durationMs < 0) return null;
  return { operation, stage, durationMs, status };
}

/** True only for a supported extension timing line. */
export function isExtensionPerformanceEvent(line: string): boolean {
  return parseExtensionPerformanceEvent(line) !== null;
}

/**
 * Builds a shareable report from known extension timing events only.
 * Package names, URLs, paths, file names, raw log lines and all other fields are omitted.
 */
export function buildExtensionPerformanceReport(
  lines: readonly string[],
  generatedAt = new Date().toISOString(),
): string | null {
  const entries: ExtensionPerformanceEntry[] = [];
  for (const line of lines) {
    const entry = parseExtensionPerformanceEvent(line);
    if (entry) entries.push(entry);
  }
  const recentEntries = entries.slice(-MAX_EXTENSION_PERFORMANCE_ENTRIES);
  if (recentEntries.length === 0) return null;
  return JSON.stringify({
    schemaVersion: 1,
    source: "Tsunagu extension_perf",
    generatedAt,
    eventCount: recentEntries.length,
    entries: recentEntries,
  }, null, 2);
}

export function getPerformanceMetricsSnapshot(
  sampleLimit = 24,
  operationLimit = 12,
): PerformanceMetricsSnapshot {
  const operations = [...requests.values()]
    .map((item) => ({
      ...item,
      averageDurationMs: item.count > 0 ? item.totalDurationMs / item.count : 0,
    }))
    .sort((a, b) => b.count - a.count || b.averageDurationMs - a.averageDurationMs)
    .slice(0, Math.max(0, operationLimit));

  const browseSourceOperations = [...browseSourceRequests.values()]
    .map((item) => ({
      ...item,
      averageDurationMs: item.count > 0 ? item.totalDurationMs / item.count : 0,
    }))
    .sort((a, b) => b.failures - a.failures || b.count - a.count || b.averageDurationMs - a.averageDurationMs);

  return {
    totalRequests,
    failedRequests,
    operations,
    browseSourceOperations,
    samples: samples.slice(-Math.max(0, sampleLimit)).reverse().map((sample) => ({ ...sample })),
    readerInteractions: readerInteractions.slice(-MAX_READER_INTERACTIONS).reverse().map((entry) => ({ ...entry })),
  };
}

/** Clears only the in-memory performance history, not application caches. */
function boundedInteger(value: number | null, minimum = 0, maximum = 1_000_000): number | null {
  return value !== null && Number.isSafeInteger(value) && value >= minimum && value <= maximum ? value : null;
}

function boundedFiniteNumber(value: number | null, minimum = 0, maximum = 1_000_000): number | null {
  return value !== null && Number.isFinite(value) && value >= minimum && value <= maximum ? value : null;
}

/** Stores allowlisted local reader diagnostics without chapter/media identifiers or text. */
export function recordReaderSeekDiagnostic(entry: Omit<ReaderSeekDiagnostic, "kind" | "recordedAt">): void {
  const styles = new Set<ReaderSeekStyle>(["single", "double", "longstrip"]);
  const inputs = new Set(["pointer", "keyboard"]);
  const pointerTypes = new Set(["mouse", "touch", "pen", "keyboard", "unknown"]);
  const outcomes = new Set<ReaderSeekOutcome>([
    "applied", "cancelled", "loading", "stale_context", "no_target",
    "invalid_slot", "invalid_strip_target", "same_slot", "mapping_mismatch",
  ]);
  if (!styles.has(entry.style) || !inputs.has(entry.input) ||
      !pointerTypes.has(entry.pointerType) || !outcomes.has(entry.outcome)) return;

  readerInteractions.push({
    kind: "seek", style: entry.style, input: entry.input, pointerType: entry.pointerType,
    rtl: entry.rtl === true, offset: entry.offset === true,
    startSlot: boundedInteger(entry.startSlot, 1),
    releaseSlot: boundedInteger(entry.releaseSlot, 1),
    hoveredSlot: boundedInteger(entry.hoveredSlot, 1),
    selectedSlot: boundedInteger(entry.selectedSlot, 1),
    targetPage: boundedInteger(entry.targetPage, 1),
    targetFlatIndex: boundedInteger(entry.targetFlatIndex),
    pageBefore: boundedInteger(entry.pageBefore) ?? 0,
    pageAfter: boundedInteger(entry.pageAfter) ?? 0,
    pageCount: boundedInteger(entry.pageCount) ?? 0,
    spreadCount: boundedInteger(entry.spreadCount) ?? 0,
    loading: entry.loading === true, contextValid: entry.contextValid === true,
    outcome: entry.outcome, recordedAt: Date.now(),
  });
  if (readerInteractions.length > MAX_READER_INTERACTIONS) {
    readerInteractions.splice(0, readerInteractions.length - MAX_READER_INTERACTIONS);
  }
}

/** Records only row positions and numeric ordering metadata, never chapter IDs or names. */
export function recordReaderChapterSelectionDiagnostic(entry: Omit<ReaderChapterSelectionDiagnostic, "kind" | "recordedAt">): void {
  readerInteractions.push({
    kind: "chapter_selection",
    visibleIndex: boundedInteger(entry.visibleIndex),
    listIndex: boundedInteger(entry.listIndex),
    currentIndex: boundedInteger(entry.currentIndex),
    chapterCount: boundedInteger(entry.chapterCount) ?? 0,
    chapterNumber: boundedFiniteNumber(entry.chapterNumber),
    sourceOrder: boundedInteger(entry.sourceOrder),
    recordedAt: Date.now(),
  });
  if (readerInteractions.length > MAX_READER_INTERACTIONS) {
    readerInteractions.splice(0, readerInteractions.length - MAX_READER_INTERACTIONS);
  }
}

export function clearPerformanceMetrics(): void {
  performanceGeneration++;
  samples.length = 0;
  readerInteractions.length = 0;
  requests.clear();
  browseSourceRequests.clear();
  totalRequests = 0;
  failedRequests = 0;
  nextSampleId = 1;
}



interface RepositorySyncPerformanceEntry {
  operation: "repository_sync";
  stage: string;
  durationMs: number;
  count: number;
  failures: number;
  status: string;
  concurrency: number;
}

const REPOSITORY_SYNC_PERFORMANCE_STAGES = new Set([
  "list_repositories", "fetch_indexes", "apply_indexes", "total",
]);
const REPOSITORY_SYNC_PERFORMANCE_STATUSES = new Set([
  "success", "partial", "error", "cancelled",
]);

/** Parses only fixed, low-sensitivity repository-sync timing fields. */
function parseRepositorySyncPerformanceEvent(line: string): RepositorySyncPerformanceEntry | null {
  const match = /(?:^|\s)repository_sync_perf stage=([a-z][a-z0-9_]*) duration_ms=(\d{1,12}) count=(\d{1,9}) failures=(\d{1,9}) status=([a-z_]+) concurrency=(\d{1,3})(?:\s|$)/.exec(line);
  if (!match) return null;
  const [, stage, durationText, countText, failuresText, status, concurrencyText] = match;
  if (!stage || !durationText || !countText || !failuresText || !status || !concurrencyText) return null;
  if (!REPOSITORY_SYNC_PERFORMANCE_STAGES.has(stage) || !REPOSITORY_SYNC_PERFORMANCE_STATUSES.has(status)) return null;

  const durationMs = Number(durationText);
  const count = Number(countText);
  const failures = Number(failuresText);
  const concurrency = Number(concurrencyText);
  if (![durationMs, count, failures, concurrency].every(Number.isSafeInteger)) return null;
  if (durationMs < 0 || count < 0 || failures < 0 || concurrency < 1 || concurrency > 16) return null;
  if (failures > count && !(count === 0 && failures === 1 && status === "error")) return null;

  return { operation: "repository_sync", stage, durationMs, count, failures, status, concurrency };
}

interface SQLiteTransactionPerformanceEntry {
  subsystem: "mokusync" | "sync" | "titles";
  operation: "capture" | "compact" | "apply" | "syncSourceChapters" | "ForSources";
  status: "success" | "begin_error" | "lock_error" | "body_error" | "clock_error" | "commit_error";
  mutexWaitMs: number | null;
  summaryCount: number | null;
  beginMs: number;
  bodyMs: number;
  commitMs: number;
  totalMs: number;
}

const SQLITE_TX_OPERATIONS: Record<SQLiteTransactionPerformanceEntry["subsystem"], readonly string[]> = {
  mokusync: ["capture", "compact", "apply"],
  sync: ["syncSourceChapters"],
  titles: ["ForSources"],
};
const SQLITE_TX_STATUSES = new Set<SQLiteTransactionPerformanceEntry["status"]>([
  "success", "begin_error", "lock_error", "body_error", "clock_error", "commit_error",
]);

function readSQLiteTimingField(line: string, field: string): number | null {
  const match = new RegExp("(?:^|\\s)" + field + "=(\\d{1,12})(?:\\s|$)").exec(line);
  if (!match?.[1]) return null;
  const value = Number(match[1]);
  return Number.isSafeInteger(value) && value >= 0 && value <= 86_400_000 ? value : null;
}

function parseSQLiteTransactionPerformanceEvent(line: string): SQLiteTransactionPerformanceEntry | null {
  const header = /(?:^|\s)sqlite_tx_perf subsystem=([a-z_]+) operation=([A-Za-z][A-Za-z0-9_]*)(?:\s|$)/.exec(line);
  if (!header) return null;
  const [, subsystem, operation] = header;
  if (!subsystem || !operation || !(subsystem in SQLITE_TX_OPERATIONS) ||
      !SQLITE_TX_OPERATIONS[subsystem as SQLiteTransactionPerformanceEntry["subsystem"]].includes(operation)) return null;

  // These subsystems emit different shapes. Chapter sync includes source_id/summaries
  // before status; title hydration has no mutex wait; Moku Sync includes mutex_wait_ms.
  // Only allowlisted numeric timings are exported, never source IDs or arbitrary fields.
  const statusMatch = /(?:^|\s)status=([a-z_]+)(?:\s|$)/.exec(line);
  if (!statusMatch?.[1] || !SQLITE_TX_STATUSES.has(statusMatch[1] as SQLiteTransactionPerformanceEntry["status"])) return null;

  const beginMs = readSQLiteTimingField(line, "begin_ms");
  const bodyMs = readSQLiteTimingField(line, "body_ms");
  const commitMs = readSQLiteTimingField(line, "commit_ms");
  const totalMs = readSQLiteTimingField(line, "total_ms");
  if (beginMs === null || bodyMs === null || commitMs === null || totalMs === null) return null;

  return {
    subsystem: subsystem as SQLiteTransactionPerformanceEntry["subsystem"],
    operation: operation as SQLiteTransactionPerformanceEntry["operation"],
    status: statusMatch[1] as SQLiteTransactionPerformanceEntry["status"],
    mutexWaitMs: readSQLiteTimingField(line, "mutex_wait_ms"),
    summaryCount: readSQLiteTimingField(line, "summaries"),
    beginMs, bodyMs, commitMs, totalMs,
  };
}

interface SQLiteCaptureBatchPerformanceEntry {
  rows: number;
  ops: number;
  durationMs: number;
  status: "success";
}

function parseSQLiteCaptureBatchPerformanceEvent(line: string): SQLiteCaptureBatchPerformanceEntry | null {
  const match = /(?:^|\s)sqlite_capture_batch_perf rows=(\d{1,9}) ops=(\d{1,9}) duration_ms=(\d{1,12}) status=(success)(?:\s|$)/.exec(line);
  if (!match) return null;
  const [, rowsText, opsText, durationText] = match;
  if (!rowsText || !opsText || !durationText) return null;
  const rows = Number(rowsText), ops = Number(opsText), durationMs = Number(durationText);
  if (![rows, ops, durationMs].every(Number.isSafeInteger) ||
      rows < 1 || rows > 128 || ops < 0 || ops > 1_000_000 || durationMs < 0 || durationMs > 86_400_000) return null;
  return { rows, ops, durationMs, status: "success" };
}

interface LibrarySQLPerformanceEntry {
  status: "success" | "empty" | "count_error" | "id_page_error" | "id_scan_error" | "id_iter_error" | "hydrate_error";
  totalMs: number;
  countMs: number;
  idPageMs: number;
  hydrateMs: number;
  total: number;
  selected: number;
  returned: number;
  offset: number;
  limit: number;
  sort: "added_at" | "title" | "last_read_at" | "latest_chapter_at" | "unread_count";
  filters: number;
}

const LIBRARY_SQL_STATUSES = new Set<LibrarySQLPerformanceEntry["status"]>([
  "success", "empty", "count_error", "id_page_error", "id_scan_error", "id_iter_error", "hydrate_error",
]);
const LIBRARY_SQL_SORTS = new Set<LibrarySQLPerformanceEntry["sort"]>([
  "added_at", "title", "last_read_at", "latest_chapter_at", "unread_count",
]);

function parseLibrarySQLPerformanceEvent(line: string): LibrarySQLPerformanceEntry | null {
  const match = /(?:^|\s)library_sql_perf status=([a-z_]+) total_ms=(\d{1,12}) count_ms=(\d{1,12}) id_page_ms=(\d{1,12}) hydrate_ms=(\d{1,12}) total=(\d{1,9}) selected=(\d{1,9}) returned=(\d{1,9}) offset=(\d{1,9}) limit=(\d{1,5}) sort=([a-z_]+) filters=(\d{1,4})(?:\s|$)/.exec(line);
  if (!match) return null;
  const [, status, totalText, countText, idText, hydrateText, rowsText, selectedText, returnedText, offsetText, limitText, sort, filtersText] = match;
  if (!status || !totalText || !countText || !idText || !hydrateText || !rowsText || !selectedText || !returnedText || !offsetText || !limitText || !sort || !filtersText) return null;
  if (!LIBRARY_SQL_STATUSES.has(status as LibrarySQLPerformanceEntry["status"]) ||
      !LIBRARY_SQL_SORTS.has(sort as LibrarySQLPerformanceEntry["sort"])) return null;
  const values = [totalText, countText, idText, hydrateText, rowsText, selectedText, returnedText, offsetText, limitText, filtersText].map(Number);
  if (!values.every(Number.isSafeInteger) || values.some((value) => value < 0)) return null;
  const [totalMs, countMs, idPageMs, hydrateMs, total, selected, returned, offset, limit, filters] = values;
  if (totalMs === undefined || countMs === undefined || idPageMs === undefined || hydrateMs === undefined ||
      total === undefined || selected === undefined || returned === undefined || offset === undefined ||
      limit === undefined || filters === undefined || limit < 1 || limit > 500 || selected > limit ||
      returned > selected || total > 100_000_000) return null;
  return {
    status: status as LibrarySQLPerformanceEntry["status"], totalMs, countMs, idPageMs, hydrateMs,
    total, selected, returned, offset, limit, sort: sort as LibrarySQLPerformanceEntry["sort"], filters,
  };
}

interface LocalSourceScanPerformanceEntry {
  status: "success" | "error";
  durationMs: number;
  titlesChecked: number;
  titlesSkippedUnchanged: number;
  chapterEntriesChecked: number;
  mediaTouched: number;
  chaptersAdded: number;
  filesLinked: number;
  rowsPruned: number;
  ingestMs: number;
  pruneMs: number;
  titleStampMs: number;
  chapterIngestMs: number;
  txBeginMs: number;
  txBodyMs: number;
  txCommitMs: number;
  pruneStampPaths: number;
  pruneStampDeleted: number;
  pruneMangaRows: number;
  pruneNovelRows: number;
  pruneEpisodeRows: number;
  pruneDbReadMs: number;
  pruneFsCheckMs: number;
  pruneDbWriteMs: number;
}

/** Parses only anonymous local-source scan timings and counters. */
function parseLocalSourceScanPerformanceEvent(line: string): LocalSourceScanPerformanceEntry | null {
  const match = /(?:^|\s)local_source_scan_perf status=(success|error) duration_ms=(\d{1,12}) titles_checked=(\d{1,9}) titles_skipped_unchanged=(\d{1,9}) chapter_entries_checked=(\d{1,9}) media_touched=(\d{1,9}) chapters_added=(\d{1,9}) files_linked=(\d{1,9}) rows_pruned=(\d{1,9})(?: ingest_ms=(\d{1,12}) prune_ms=(\d{1,12}) title_stamp_ms=(\d{1,12}) chapter_ingest_ms=(\d{1,12}) tx_begin_ms=(\d{1,12}) tx_body_ms=(\d{1,12}) tx_commit_ms=(\d{1,12}))?(?: prune_stamp_paths=(\d{1,9}) prune_stamp_deleted=(\d{1,9}) prune_manga_rows=(\d{1,9}) prune_novel_rows=(\d{1,9}) prune_episode_rows=(\d{1,9}) prune_db_read_ms=(\d{1,12}) prune_fs_check_ms=(\d{1,12}) prune_db_write_ms=(\d{1,12}))?(?:\s|$)/.exec(line);
  if (!match) return null;
  const [, status, durationText, titlesText, unchangedText, entriesText, mediaText, chaptersText, filesText, prunedText,
    ingestText, pruneText, stampText, chapterIngestText, txBeginText, txBodyText, txCommitText,
    pruneStampText, pruneStampDeletedText, pruneMangaText, pruneNovelText, pruneEpisodeText,
    pruneDbReadText, pruneFsCheckText, pruneDbWriteText] = match;
  if (!status || !durationText || !titlesText || !unchangedText || !entriesText || !mediaText || !chaptersText || !filesText || !prunedText) return null;
  const values = [durationText, titlesText, unchangedText, entriesText, mediaText, chaptersText, filesText, prunedText,
    ingestText ?? "0", pruneText ?? "0", stampText ?? "0", chapterIngestText ?? "0",
    txBeginText ?? "0", txBodyText ?? "0", txCommitText ?? "0",
    pruneStampText ?? "0", pruneStampDeletedText ?? "0", pruneMangaText ?? "0",
    pruneNovelText ?? "0", pruneEpisodeText ?? "0", pruneDbReadText ?? "0",
    pruneFsCheckText ?? "0", pruneDbWriteText ?? "0"].map(Number);
  if (!values.every(Number.isSafeInteger) || values.some(value => value < 0 || value > 100_000_000)) return null;
  const [durationMs, titlesChecked, titlesSkippedUnchanged, chapterEntriesChecked, mediaTouched, chaptersAdded, filesLinked, rowsPruned,
    ingestMs, pruneMs, titleStampMs, chapterIngestMs, txBeginMs, txBodyMs, txCommitMs,
    pruneStampPaths, pruneStampDeleted, pruneMangaRows, pruneNovelRows, pruneEpisodeRows,
    pruneDbReadMs, pruneFsCheckMs, pruneDbWriteMs] = values;
  if (durationMs === undefined || titlesChecked === undefined || titlesSkippedUnchanged === undefined ||
      chapterEntriesChecked === undefined || mediaTouched === undefined || chaptersAdded === undefined ||
      filesLinked === undefined || rowsPruned === undefined || ingestMs === undefined || pruneMs === undefined ||
      titleStampMs === undefined || chapterIngestMs === undefined || txBeginMs === undefined ||
      txBodyMs === undefined || txCommitMs === undefined || pruneStampPaths === undefined ||
      pruneStampDeleted === undefined || pruneMangaRows === undefined || pruneNovelRows === undefined ||
      pruneEpisodeRows === undefined || pruneDbReadMs === undefined || pruneFsCheckMs === undefined ||
      pruneDbWriteMs === undefined || durationMs > 86_400_000 ||
      [ingestMs, pruneMs, titleStampMs, chapterIngestMs, txBeginMs, txBodyMs, txCommitMs,
        pruneDbReadMs, pruneFsCheckMs, pruneDbWriteMs].some(value => value > 86_400_000) ||
      pruneStampDeleted > pruneStampPaths || titlesSkippedUnchanged > titlesChecked || mediaTouched > titlesChecked) return null;
  return {
    status: status as LocalSourceScanPerformanceEntry["status"],
    durationMs, titlesChecked, titlesSkippedUnchanged, chapterEntriesChecked,
    mediaTouched, chaptersAdded, filesLinked, rowsPruned,
    ingestMs, pruneMs, titleStampMs, chapterIngestMs, txBeginMs, txBodyMs, txCommitMs,
    pruneStampPaths, pruneStampDeleted, pruneMangaRows, pruneNovelRows, pruneEpisodeRows,
    pruneDbReadMs, pruneFsCheckMs, pruneDbWriteMs,
  };
}

interface GraphQLLoaderPerformanceEntry {
  operation: "Library" | "OrphanedDownloads" | "Media" | "Chapters" | "SyncChapters" | "RescanLocalMedia";
  loader: string;
  keys: number;
  status: "success" | "error";
  durationMs: number;
}

const GRAPHQL_LOADER_OPERATIONS = new Set<GraphQLLoaderPerformanceEntry["operation"]>([
  "Library", "OrphanedDownloads", "Media", "Chapters", "SyncChapters", "RescanLocalMedia",
]);
const GRAPHQL_LOADERS = new Set([
  "LibraryChapterMetricsByMedia", "TagsByMedia", "GenresByMedia", "ProgressByMedia",
  "FoldersByMedia", "NextUnreadByMedia", "LatestChapterByMedia", "ExtensionByID",
  "ProgressByChapter", "DownloadedPagesByChapter", "DownloadedByChapter.Pages",
  "DownloadedByChapter.Novels", "DownloadedByChapter.Streams", "TrackLinksByMedia",
  "DownloadFolderPath", "MetadataLinkByMedia",
]);

function parseGraphQLLoaderPerformanceEvent(line: string): GraphQLLoaderPerformanceEntry | null {
  const match = /(?:^|\s)graphql_loader_perf operation=([A-Za-z]+) loader=([A-Za-z][A-Za-z0-9_.]*) keys=(\d{1,9}) status=(success|error) duration_ms=(\d{1,12})(?:\s|$)/.exec(line);
  if (!match) return null;
  const [, operation, loader, keysText, status, durationText] = match;
  if (!operation || !loader || !keysText || !status || !durationText ||
      !GRAPHQL_LOADER_OPERATIONS.has(operation as GraphQLLoaderPerformanceEntry["operation"]) ||
      !GRAPHQL_LOADERS.has(loader)) return null;
  const keys = Number(keysText), durationMs = Number(durationText);
  if (!Number.isSafeInteger(keys) || keys < 0 || keys > 1_000_000 ||
      !Number.isSafeInteger(durationMs) || durationMs < 0 || durationMs > 86_400_000) return null;
  return {
    operation: operation as GraphQLLoaderPerformanceEntry["operation"],
    loader, keys, status: status as GraphQLLoaderPerformanceEntry["status"], durationMs,
  };
}

interface GraphQLOperationPerformanceEntry {
  operation: "Library" | "OrphanedDownloads" | "Media" | "Chapters" | "SyncChapters" | "RescanLocalMedia" | "About";
  durationMs: number;
  status: "success" | "error";
  errors: number;
  dbOpen: number;
  dbInUse: number;
  dbIdle: number;
  dbWaitCountWindow: number;
  dbWaitMsWindow: number;
}

const GRAPHQL_PROFILE_OPERATIONS = new Set<GraphQLOperationPerformanceEntry["operation"]>([
  "Library", "OrphanedDownloads", "Media", "Chapters", "SyncChapters", "RescanLocalMedia", "About",
]);

function parseGraphQLOperationPerformanceEvent(line: string): GraphQLOperationPerformanceEntry | null {
  const match = /(?:^|\s)graphql_operation_perf operation=([A-Za-z]+) duration_ms=(\d{1,12}) status=(success|error) errors=(\d{1,6}) db_open=(\d{1,6}) db_in_use=(\d{1,6}) db_idle=(\d{1,6}) db_wait_count_window=(\d{1,12}) db_wait_ms_window=(\d{1,12})(?:\s|$)/.exec(line);
  if (!match) return null;
  const [, operation, durationText, status, errorsText, openText, inUseText, idleText, waitsText, waitMsText] = match;
  if (!operation || !durationText || !status || !errorsText || !openText || !inUseText || !idleText || !waitsText || !waitMsText ||
      !GRAPHQL_PROFILE_OPERATIONS.has(operation as GraphQLOperationPerformanceEntry["operation"])) return null;
  const values = [durationText, errorsText, openText, inUseText, idleText, waitsText, waitMsText].map(Number);
  if (!values.every(Number.isSafeInteger) || values.some((value) => value < 0)) return null;
  const [durationMs, errors, dbOpen, dbInUse, dbIdle, dbWaitCountWindow, dbWaitMsWindow] = values;
  if (durationMs === undefined || errors === undefined || dbOpen === undefined || dbInUse === undefined ||
      dbIdle === undefined || dbWaitCountWindow === undefined || dbWaitMsWindow === undefined ||
      dbOpen > 1024 || dbInUse > dbOpen || dbIdle > dbOpen) return null;
  return {
    operation: operation as GraphQLOperationPerformanceEntry["operation"],
    durationMs, status: status as GraphQLOperationPerformanceEntry["status"], errors,
    dbOpen, dbInUse, dbIdle, dbWaitCountWindow, dbWaitMsWindow,
  };
}

interface GraphQLFieldPerformanceEntry {
  operation: "Library" | "OrphanedDownloads" | "Media" | "Chapters" | "SyncChapters" | "RescanLocalMedia" | "About";
  field: string;
  calls: number;
  totalMs: number;
  maxMs: number;
  failures: number;
}

const GRAPHQL_FIELD_NAMES = new Set([
  "Query.library", "Query.media", "Query.chapter", "Query.chapters", "Query.about",
  "Mutation.rescanLocalMedia",
  "MediaPage.items", "MediaPage.total", "MediaPage.hasMore",
  "Media.chapters", "Media.chapterCount", "Media.unreadCount", "Media.downloadedCount",
  "Media.bookmarkedCount", "Media.nextUnreadChapter", "Media.latestChapter",
  "Media.readingProgress", "Media.tags", "Media.genres", "Media.folders", "Media.trackLinks",
  "Media.metadata", "Media.source", "Media.downloadFolderPath",
  "Chapter.readingProgress", "Chapter.completed", "Chapter.downloaded", "Chapter.download",
  "Chapter.pages", "Chapter.pageCount", "Chapter.videoStream",
]);

function parseGraphQLFieldPerformanceEvent(line: string): GraphQLFieldPerformanceEntry | null {
  const match = /(?:^|\s)graphql_field_perf operation=([A-Za-z]+) field=([A-Za-z][A-Za-z0-9_]*\.[A-Za-z][A-Za-z0-9_]*) calls=(\d{1,9}) total_ms=(\d{1,12}) max_ms=(\d{1,12}) failures=(\d{1,9})(?:\s|$)/.exec(line);
  if (!match) return null;
  const [, operation, field, callsText, totalText, maxText, failuresText] = match;
  if (!operation || !field || !callsText || !totalText || !maxText || !failuresText ||
      !GRAPHQL_PROFILE_OPERATIONS.has(operation as GraphQLFieldPerformanceEntry["operation"]) ||
      !GRAPHQL_FIELD_NAMES.has(field)) return null;
  const values = [callsText, totalText, maxText, failuresText].map(Number);
  if (!values.every(Number.isSafeInteger) || values.some((value) => value < 0)) return null;
  const [calls, totalMs, maxMs, failures] = values;
  if (calls === undefined || totalMs === undefined || maxMs === undefined || failures === undefined ||
      calls < 1 || calls > 1_000_000 || failures > calls || maxMs > totalMs ||
      totalMs > 86_400_000 || maxMs > 86_400_000) return null;
  return {
    operation: operation as GraphQLFieldPerformanceEntry["operation"],
    field, calls, totalMs, maxMs, failures,
  };
}

/** True only for explicitly allowlisted, numeric backend timing records. */
export function isBackendPerformanceEvent(line: string): boolean {
  return isExtensionPerformanceEvent(line) ||
    parseRepositorySyncPerformanceEvent(line) !== null ||
    parseSQLiteTransactionPerformanceEvent(line) !== null ||
    parseSQLiteCaptureBatchPerformanceEvent(line) !== null ||
    parseLibrarySQLPerformanceEvent(line) !== null ||
    parseLocalSourceScanPerformanceEvent(line) !== null ||
    parseGraphQLLoaderPerformanceEvent(line) !== null ||
    parseGraphQLOperationPerformanceEvent(line) !== null ||
    parseGraphQLFieldPerformanceEvent(line) !== null;
}

/**
 * Exports only allowlisted extension, repository, SQLite and GraphQL timing fields.
 * Raw log lines, URLs, IDs, names supplied by sources, paths and error messages are omitted.
 */
export function buildBackendPerformanceReport(
  lines: readonly string[],
  generatedAt = new Date().toISOString(),
): string | null {
  const extensionEntries: ExtensionPerformanceEntry[] = [];
  const repositorySyncEntries: RepositorySyncPerformanceEntry[] = [];
  const sqliteTransactionEntries: SQLiteTransactionPerformanceEntry[] = [];
  const sqliteCaptureBatchEntries: SQLiteCaptureBatchPerformanceEntry[] = [];
  const libraryQueryEntries: LibrarySQLPerformanceEntry[] = [];
  const localSourceScanEntries: LocalSourceScanPerformanceEntry[] = [];
  const graphqlLoaderEntries: GraphQLLoaderPerformanceEntry[] = [];
  const graphqlOperationEntries: GraphQLOperationPerformanceEntry[] = [];
  const graphqlFieldEntries: GraphQLFieldPerformanceEntry[] = [];

  for (const line of lines) {
    const extensionEntry = parseExtensionPerformanceEvent(line);
    if (extensionEntry) {
      extensionEntries.push(extensionEntry);
      continue;
    }
    const repositoryEntry = parseRepositorySyncPerformanceEvent(line);
    if (repositoryEntry) {
      repositorySyncEntries.push(repositoryEntry);
      continue;
    }
    const sqliteTransactionEntry = parseSQLiteTransactionPerformanceEvent(line);
    if (sqliteTransactionEntry) {
      sqliteTransactionEntries.push(sqliteTransactionEntry);
      continue;
    }
    const captureBatchEntry = parseSQLiteCaptureBatchPerformanceEvent(line);
    if (captureBatchEntry) {
      sqliteCaptureBatchEntries.push(captureBatchEntry);
      continue;
    }
    const libraryEntry = parseLibrarySQLPerformanceEvent(line);
    if (libraryEntry) {
      libraryQueryEntries.push(libraryEntry);
      continue;
    }
    const localScanEntry = parseLocalSourceScanPerformanceEvent(line);
    if (localScanEntry) {
      localSourceScanEntries.push(localScanEntry);
      continue;
    }
    const loaderEntry = parseGraphQLLoaderPerformanceEvent(line);
    if (loaderEntry) {
      graphqlLoaderEntries.push(loaderEntry);
      continue;
    }
    const operationEntry = parseGraphQLOperationPerformanceEvent(line);
    if (operationEntry) { graphqlOperationEntries.push(operationEntry); continue; }
    const fieldEntry = parseGraphQLFieldPerformanceEvent(line);
    if (fieldEntry) graphqlFieldEntries.push(fieldEntry);
  }

  const recentExtensions = extensionEntries.slice(-MAX_EXTENSION_PERFORMANCE_ENTRIES);
  const recentRepositorySync = repositorySyncEntries.slice(-MAX_REPOSITORY_SYNC_PERFORMANCE_ENTRIES);
  const recentSQLiteTransactions = sqliteTransactionEntries.slice(-400);
  const recentCaptureBatches = sqliteCaptureBatchEntries.slice(-200);
  const recentLibraryQueries = libraryQueryEntries.slice(-200);
  const recentLocalSourceScans = localSourceScanEntries.slice(-100);
  const recentGraphQLLoaders = graphqlLoaderEntries.slice(-400);
  const recentGraphQLOperations = graphqlOperationEntries.slice(-200);
  const recentGraphQLFields = graphqlFieldEntries.slice(-400);
  const eventCount = recentExtensions.length + recentRepositorySync.length +
    recentSQLiteTransactions.length + recentCaptureBatches.length + recentLibraryQueries.length +
    recentLocalSourceScans.length + recentGraphQLLoaders.length + recentGraphQLOperations.length + recentGraphQLFields.length;
  if (eventCount === 0) return null;

  return JSON.stringify({
    schemaVersion: 2,
    source: "Tsunagu backend performance timings",
    generatedAt,
    eventCount,
    extensionEntries: recentExtensions,
    repositorySyncEntries: recentRepositorySync,
    sqliteTransactionEntries: recentSQLiteTransactions,
    sqliteCaptureBatchEntries: recentCaptureBatches,
    libraryQueryEntries: recentLibraryQueries,
    localSourceScanEntries: recentLocalSourceScans,
    graphqlLoaderEntries: recentGraphQLLoaders,
    graphqlOperationEntries: recentGraphQLOperations,
    graphqlFieldEntries: recentGraphQLFields,
  }, null, 2);
}
