import { gql, baseUrl } from './gql'
import { GraphQLError } from '#lib/graphql/client.ts'
import type { StorageInfo, DatabaseBackup, BackupImportResult } from '#lib/server-adapters/types.ts'

const STORAGE_FIELDS = `
	usedBytes totalBytes freeBytes downloadsFreeBytes dataDir mediaDir databasePath
	categories { key label path bytes fileCount clearable }
`
const LEGACY_STORAGE_FIELDS = `
	usedBytes totalBytes freeBytes dataDir mediaDir databasePath
	categories { key label path bytes fileCount clearable }
`
const BACKUP_FIELDS = `name path bytes createdAt kind`

function isMissingDownloadsFreeBytes(error: unknown): boolean {
	return error instanceof GraphQLError &&
		/Cannot query field/i.test(error.message) &&
		error.message.includes('downloadsFreeBytes') &&
		error.message.includes('StorageInfo')
}

function sameStoragePath(a: string, b: string): boolean {
	const normalize = (path: string) => {
		const windowsPath = path.includes(String.fromCharCode(92)) || /^[a-z]:/i.test(path)
		const clean = path.trim().replaceAll(String.fromCharCode(92), '/').replace(/\/+$/, '')
		return windowsPath ? clean.toLowerCase() : clean
	}
	return normalize(a) === normalize(b)
}

async function withStorageFieldFallback(fetchInfo: (fields: string) => Promise<StorageInfo>): Promise<StorageInfo> {
	try {
		return await fetchInfo(STORAGE_FIELDS)
	} catch (error) {
		if (!isMissingDownloadsFreeBytes(error)) throw error
		const info = await fetchInfo(LEGACY_STORAGE_FIELDS)
		const downloadsPath = info.categories?.find(category => category.key === 'downloads')?.path
		const mediaPath = info.mediaDir
		// Older servers can safely reuse MediaDir capacity only when both paths match.
		// A separate path may be another volume, so report capacity as unknown instead.
		return {
			...info,
			downloadsFreeBytes: downloadsPath && mediaPath && sameStoragePath(downloadsPath, mediaPath)
				? info.freeBytes
				: null,
		}
	}
}

export const storage = {
	async storageInfo(): Promise<StorageInfo> {
		return withStorageFieldFallback(async fields => {
			const data = await gql<{ storageInfo: StorageInfo }>(
				`query StorageInfo { storageInfo { ${fields} } }`,
				undefined,
				baseUrl(),
			)
			return data.storageInfo
		})
	},

	async clearStorageCategory(key: string): Promise<StorageInfo> {
		return withStorageFieldFallback(async fields => {
			const data = await gql<{ clearStorageCategory: StorageInfo }>(
				`mutation ClearStorageCategory($key: String!) {
					clearStorageCategory(key: $key) { ${fields} }
				}`,
				{ key },
				baseUrl(),
			)
			return data.clearStorageCategory
		})
	},

	async relocateDownloads(newPath: string, migrate: boolean): Promise<{ newPath: string; migrated: boolean; movedFiles: number; movedBytes: number }> {
		const data = await gql<{ relocateDownloads: { newPath: string; migrated: boolean; movedFiles: number; movedBytes: number } }>(
			`mutation RelocateDownloads($newPath: String!, $migrate: Boolean!) {
				relocateDownloads(newPath: $newPath, migrate: $migrate) { newPath migrated movedFiles movedBytes }
			}`,
			{ newPath, migrate },
			baseUrl(),
		)
		return data.relocateDownloads
	},

	async relocateLocalSource(newPath: string, migrate: boolean): Promise<{ newPath: string; migrated: boolean; movedFiles: number; movedBytes: number }> {
		const data = await gql<{ relocateLocalSource: { newPath: string; migrated: boolean; movedFiles: number; movedBytes: number } }>(
			`mutation RelocateLocalSource($newPath: String!, $migrate: Boolean!) {
				relocateLocalSource(newPath: $newPath, migrate: $migrate) { newPath migrated movedFiles movedBytes }
			}`,
			{ newPath, migrate },
			baseUrl(),
		)
		return data.relocateLocalSource
	},

	async migrateMangaDownloadFormat(
		target: 'loose' | 'cbz',
	): Promise<{ chaptersMigrated: number; pagesMigrated: number; chaptersFailed: number; chaptersAlreadyTarget: number }> {
		const data = await gql<{
			migrateMangaDownloadFormat: { chaptersMigrated: number; pagesMigrated: number; chaptersFailed: number; chaptersAlreadyTarget: number }
		}>(
			`mutation MigrateMangaDownloadFormat($target: String!) {
				migrateMangaDownloadFormat(target: $target) { chaptersMigrated pagesMigrated chaptersFailed chaptersAlreadyTarget }
			}`,
			{ target },
			baseUrl(),
		)
		return data.migrateMangaDownloadFormat
	},

	async databaseBackups(): Promise<DatabaseBackup[]> {
		const data = await gql<{ databaseBackups: DatabaseBackup[] }>(
			`query DatabaseBackups { databaseBackups { ${BACKUP_FIELDS} } }`,
			undefined,
			baseUrl(),
		)
		return data.databaseBackups
	},

	async createDatabaseBackup(): Promise<DatabaseBackup> {
		const data = await gql<{ createDatabaseBackup: DatabaseBackup }>(
			`mutation CreateDatabaseBackup { createDatabaseBackup { ${BACKUP_FIELDS} } }`,
			undefined,
			baseUrl(),
		)
		return data.createDatabaseBackup
	},

	async restoreDatabaseBackup(name: string): Promise<boolean> {
		const data = await gql<{ restoreDatabaseBackup: boolean }>(
			`mutation RestoreDatabaseBackup($name: String!) { restoreDatabaseBackup(name: $name) }`,
			{ name },
			baseUrl(),
		)
		return data.restoreDatabaseBackup
	},

	async deleteDatabaseBackup(name: string): Promise<boolean> {
		const data = await gql<{ deleteDatabaseBackup: boolean }>(
			`mutation DeleteDatabaseBackup($name: String!) { deleteDatabaseBackup(name: $name) }`,
			{ name },
			baseUrl(),
		)
		return data.deleteDatabaseBackup
	},

	async exportMihonBackup(): Promise<DatabaseBackup> {
		const data = await gql<{ exportMihonBackup: DatabaseBackup }>(
			`mutation ExportMihonBackup { exportMihonBackup { ${BACKUP_FIELDS} } }`,
			undefined,
			baseUrl(),
		)
		return data.exportMihonBackup
	},

	async importMihonBackup(name: string): Promise<BackupImportResult> {
		const data = await gql<{ importMihonBackup: BackupImportResult }>(
			`mutation ImportMihonBackup($name: String!) {
				importMihonBackup(name: $name) { mangaImported mangaSkipped categoriesImported trackingImported warnings }
			}`,
			{ name },
			baseUrl(),
		)
		return data.importMihonBackup
	},
}
