import { tsunagu } from '#lib/server-adapters/tsunagu/index.ts'
import { seriesState } from '#lib/state/series.svelte.ts'
import { settingsState, updateSettings } from '#lib/state/settings.svelte.ts'
import type { Chapter, LibraryEntry } from '#lib/server-adapters/types.ts'
import { remapMigrationBookmarks, type BookmarkCarryoverResult } from '#lib/components/extensions/lib/sourceMigrationBookmarks.ts'

async function resolveExtensionId(idOrPkg: string): Promise<string> {
	if (/^\d+$/.test(idOrPkg)) return idOrPkg
	const exts = await tsunagu.installedExtensions()
	const hit = exts.find((e) => e.packageName === idOrPkg || e.id === idOrPkg)
	if (!hit) throw new Error(`Unknown migration target: ${idOrPkg}`)
	return hit.id
}

export function hasBookmarks(mediaId: string): boolean {
	return seriesState.bookmarks.some((b) => b.mangaId === mediaId)
}

export function carryOverPrefs(fromMediaId: string, toMediaId: string | null | undefined) {
	if (!toMediaId || fromMediaId === toMediaId) return
	const prefs = settingsState.settings.mangaPrefs ?? {}
	const from = seriesState.prefsFor(fromMediaId)
	if (Object.keys(from).length && !prefs[toMediaId]) {
		updateSettings({ mangaPrefs: { ...prefs, [toMediaId]: from } })
	}
}

export function carryOverBookmarks(
	fromMediaId: string,
	oldChapters: ReadonlyArray<Pick<Chapter, "id" | "number">>,
	entry: LibraryEntry,
	newChapters: ReadonlyArray<Pick<Chapter, "id" | "number">> = entry.chapters ?? [],
): BookmarkCarryoverResult {
	const plan = remapMigrationBookmarks(seriesState.bookmarks, fromMediaId, oldChapters, newChapters, entry)
	seriesState.setBookmarks(plan.bookmarks)
	return plan.result
}

export interface MigrateResult {
	entry: LibraryEntry
	newChapters: Chapter[]
}

export async function migrateMedia(
	fromMediaId: string,
	toExtensionId: string,
	toExternalId: string,
): Promise<MigrateResult> {
	const oldChapters = await tsunagu.chapters(fromMediaId).catch(() => [])
	const extId = await resolveExtensionId(toExtensionId)
	const entry = await tsunagu.migrateMedia(fromMediaId, extId, toExternalId)

	let newChapters = await tsunagu.chapters(entry.id).catch(() => [])
	if (hasBookmarks(fromMediaId) && newChapters.length === 0) {
		newChapters = await tsunagu.syncChapters(entry.id).catch(() => [])
	}
	carryOverBookmarks(fromMediaId, oldChapters, entry, newChapters)
	carryOverPrefs(fromMediaId, entry.id)
	return { entry, newChapters }
}
