import type { StorageInfo } from '#lib/server-adapters/types.ts'

export function sameStoragePath(a: string | null | undefined, b: string | null | undefined): boolean {
	if (!a?.trim() || !b?.trim()) return false
	const normalize = (path: string) => {
		const value = path.trim()
		const windowsPath = value.includes(String.fromCharCode(92)) || /^[a-z]:/i.test(value) || value.startsWith('//')
		let clean = value.replaceAll(String.fromCharCode(92), '/')
		// Keep C:/ distinct from C:, which is drive-relative rather than a root.
		const isDriveRoot = /^[a-z]:\/$/i.test(clean)
		while (!isDriveRoot && clean.length > 1 && clean.endsWith('/')) clean = clean.slice(0, -1)
		return windowsPath ? clean.toLowerCase() : clean
	}
	return normalize(a) === normalize(b)
}

/**
 * Older Tsunagu versions do not expose downloadsFreeBytes. Reuse the legacy
 * freeBytes value only when the server reports Downloads and Media at exactly
 * the same normalized path; a different or unknown path may be another volume.
 */
export function legacyDownloadsFreeBytes(
	info: Pick<StorageInfo, 'freeBytes' | 'mediaDir' | 'categories'>,
): number | null {
	const downloadsPath = info.categories?.find(category => category.key === 'downloads')?.path
	return sameStoragePath(downloadsPath, info.mediaDir) ? info.freeBytes : null
}
