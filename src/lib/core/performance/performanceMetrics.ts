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

/** Extracts only the GraphQL operation name; query text and variables are never retained. */
export function graphQLOperationName(query: string): string {
  const match = /\b(query|mutation|subscription)\s+([_A-Za-z][_0-9A-Za-z]*)/.exec(query);
  if (match) return match[2].slice(0, 80);
  const anonymous = /\b(query|mutation|subscription)\b/.exec(query);
  return anonymous ? `anonymous-${anonymous[1]}` : "unknown";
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
  return "REQUEST_ERROR";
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
