import { tsunagu } from '#lib/server-adapters/tsunagu/index.ts'
import { seriesState } from '#lib/state/series.svelte.ts'
import { settingsState, updateSettings } from '#lib/state/settings.svelte.ts'
import type { Chapter, LibraryEntry } from '#lib/server-adapters/types.ts'

const numKey = (n: number) => Math.round(n * 100)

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

export interface BookmarkCarryoverResult {
	total: number
	moved: number
	remaining: number
}

/** Keep unmatched bookmarks on the original title instead of silently deleting them. */
export function carryOverBookmarks(
	fromMediaId: string,
	oldChapters: ReadonlyArray<Pick<Chapter, "id" | "number">>,
	entry: LibraryEntry,
	newChapters: ReadonlyArray<Pick<Chapter, "id" | "number">> = entry.chapters ?? [],
): BookmarkCarryoverResult {
	const existing = seriesState.bookmarks
	const sourceBookmarks = existing.filter(bookmark => bookmark.mangaId === fromMediaId)
	if (!sourceBookmarks.length) return { total: 0, moved: 0, remaining: 0 }

	const oldNumById = new Map(oldChapters.map(chapter => [chapter.id, chapter.number ?? -1]))
	const numToNew = new Map<number, string>()
	for (const chapter of newChapters) {
		const number = chapter.number ?? -1
		if (number >= 0 && !numToNew.has(numKey(number))) numToNew.set(numKey(number), chapter.id)
	}

	let moved = 0
	const next = existing.map(bookmark => {
		if (bookmark.mangaId !== fromMediaId) return bookmark
		const number = oldNumById.get(bookmark.chapterId) ?? -1
		const newChapterId = number >= 0 ? numToNew.get(numKey(number)) : undefined
		if (!newChapterId) return bookmark
		moved++
		return {
			...bookmark,
			mangaId: entry.id,
			chapterId: newChapterId,
			mangaTitle: entry.title,
			thumbnailUrl: entry.thumbnailUrl ?? bookmark.thumbnailUrl,
		}
	})
	seriesState.setBookmarks(next)
	return { total: sourceBookmarks.length, moved, remaining: sourceBookmarks.length - moved }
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
