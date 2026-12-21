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

export interface PerformanceMetricsSnapshot {
  totalRequests: number;
  failedRequests: number;
  operations: GraphQLRequestSummary[];
  samples: PerformanceSample[];
}

type MutableRequestSummary = Omit<GraphQLRequestSummary, "averageDurationMs">;

const MAX_SAMPLES = 160;
const MAX_OPERATIONS = 80;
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
const requests = new Map<string, MutableRequestSummary>();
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
  samples.push({
    id: nextSampleId++,
    name: name.trim().slice(0, 100) || "unnamed",
    durationMs: duration,
    requestCount: Math.max(0, Math.floor(requestCount)),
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
    schemaVersion: 1,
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
    samples: snapshot.samples.map((sample) => ({
      name: sample.name,
      durationMs: sample.durationMs,
      requestCount: sample.requestCount,
      status: sample.status,
      recordedAt: sample.recordedAt,
    })),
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

  return {
    totalRequests,
    failedRequests,
    operations,
    samples: samples.slice(-Math.max(0, sampleLimit)).reverse().map((sample) => ({ ...sample })),
  };
}

/** Clears only the in-memory performance history, not application caches. */
export function clearPerformanceMetrics(): void {
  performanceGeneration++;
  samples.length = 0;
  requests.clear();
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

/** True only for one of the explicitly supported, sanitized backend timing events. */
export function isBackendPerformanceEvent(line: string): boolean {
  return isExtensionPerformanceEvent(line) || parseRepositorySyncPerformanceEvent(line) !== null;
}

/**
 * Exports only allowlisted extension-install and repository-sync timing fields.
 * Raw log lines, URLs, repository names, package names, paths and server errors are excluded.
 */
export function buildBackendPerformanceReport(
  lines: readonly string[],
  generatedAt = new Date().toISOString(),
): string | null {
  const extensionEntries: ExtensionPerformanceEntry[] = [];
  const repositorySyncEntries: RepositorySyncPerformanceEntry[] = [];

  for (const line of lines) {
    const extensionEntry = parseExtensionPerformanceEvent(line);
    if (extensionEntry) {
      extensionEntries.push(extensionEntry);
      continue;
    }
    const repositoryEntry = parseRepositorySyncPerformanceEvent(line);
    if (repositoryEntry) repositorySyncEntries.push(repositoryEntry);
  }

  const recentExtensions = extensionEntries.slice(-MAX_EXTENSION_PERFORMANCE_ENTRIES);
  const recentRepositorySync = repositorySyncEntries.slice(-MAX_REPOSITORY_SYNC_PERFORMANCE_ENTRIES);
  const eventCount = recentExtensions.length + recentRepositorySync.length;
  if (eventCount === 0) return null;

  return JSON.stringify({
    schemaVersion: 1,
    source: "Tsunagu backend performance timings",
    generatedAt,
    eventCount,
    extensionEntries: recentExtensions,
    repositorySyncEntries: recentRepositorySync,
  }, null, 2);
}
