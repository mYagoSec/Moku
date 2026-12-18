import { platformService } from "#lib/platform-service/index.ts";
import {
  isSourceMigrationDraftFor,
  isSourceMigrationJobResumeFor,
  type SourceMigrationDraft,
  type SourceMigrationJobResume,
} from "#lib/components/extensions/lib/sourceMigrationDraft.ts";

export interface PersistedSourceMigration {
  version: 1;
  serverUrl: string;
  updatedAt: number;
  draft: SourceMigrationDraft | null;
  jobResume: SourceMigrationJobResume | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Reject malformed state and snapshots belonging to another server/library. */
export function normalizeSourceMigrationPersistence(raw: unknown, serverUrl: string): PersistedSourceMigration | null {
  if (!isRecord(raw) || raw.version !== 1 || raw.serverUrl !== serverUrl) return null;

  const candidateDraft = raw.draft;
  const draft = isRecord(candidateDraft) &&
    typeof candidateDraft.sourceId === "string" &&
    Array.isArray(candidateDraft.mangaIds) &&
    candidateDraft.mangaIds.every(id => typeof id === "string") &&
    isSourceMigrationDraftFor(candidateDraft as unknown as SourceMigrationDraft, candidateDraft.sourceId, candidateDraft.mangaIds as string[])
    ? candidateDraft as unknown as SourceMigrationDraft
    : null;

  const candidateResume = raw.jobResume;
  const jobResume = isRecord(candidateResume) &&
    typeof candidateResume.sourceId === "string" &&
    Array.isArray(candidateResume.mangaIds) &&
    candidateResume.mangaIds.every(id => typeof id === "string") &&
    isSourceMigrationJobResumeFor(candidateResume as unknown as SourceMigrationJobResume, candidateResume.sourceId, candidateResume.mangaIds as string[])
    ? candidateResume as unknown as SourceMigrationJobResume
    : null;

  if (!draft && !jobResume) return null;
  return {
    version: 1,
    serverUrl,
    updatedAt: typeof raw.updatedAt === "number" && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
    draft: draft ? cloneJson(draft) : null,
    jobResume: jobResume ? cloneJson(jobResume) : null,
  };
}

export async function loadSourceMigrationPersistence(serverUrl: string): Promise<PersistedSourceMigration | null> {
  const raw = await platformService.loadStore("source-migration");
  const value = normalizeSourceMigrationPersistence(raw, serverUrl);
  if (raw != null && !value) await platformService.saveStore("source-migration", null);
  return value;
}

export async function saveSourceMigrationPersistence(
  serverUrl: string,
  draft: SourceMigrationDraft | null,
  jobResume: SourceMigrationJobResume | null,
): Promise<void> {
  if (!draft && !jobResume) {
    await platformService.saveStore("source-migration", null);
    return;
  }
  await platformService.saveStore("source-migration", {
    version: 1,
    serverUrl,
    updatedAt: Date.now(),
    draft: draft ? cloneJson(draft) : null,
    jobResume: jobResume ? cloneJson(jobResume) : null,
  } satisfies PersistedSourceMigration);
}

export async function clearSourceMigrationPersistence(): Promise<void> {
  await platformService.saveStore("source-migration", null);
}
