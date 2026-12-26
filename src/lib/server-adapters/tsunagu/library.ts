import { gql, baseUrl, allLibraryPages } from './gql'
import { AuthRequiredError, GraphQLError } from '#lib/graphql/client.ts'
import { authHeaders, handleUnauthorized } from '#lib/state/auth.svelte.ts'
import type { ContentType, LibraryEntry, ExtensionLibraryEntry, Chapter, MediaSource, MediaMetadata, MetadataCandidate, DuplicateTitle, DuplicatePair } from '#lib/server-adapters/types.ts'

const SOURCE_FIELDS = `id kind extensionId sourceId extensionName extensionIconUrl extensionLang packageName externalId title coverUrl active priority chapterCount available extensionRemovedAt chaptersSyncedAt addedAt`

// Servers before title sources reject the sources fields.
const sourcesSupport = new Map<string, boolean>()
const mediaSourcesSupport = new Map<string, boolean>()
const chaptersSyncedAtSupport = new Map<string, boolean>()

function isValidationError(e: unknown): boolean {
	return e instanceof GraphQLError && e.code === 'GRAPHQL_VALIDATION_FAILED'
}

export interface MigrationItemInput {
	mediaId: string
	toExtensionId: string
	toExternalId: string
}

export type MigrationItemState = 'PENDING' | 'MIGRATING' | 'MIGRATED' | 'FAILED' | 'SKIPPED'

export interface MigrationItem {
	mediaId: string
	title: string
	state: MigrationItemState
	error: string | null
	newMediaId: string | null
	fromExtensionId: string | null
	fromExternalId: string | null
	toExtensionId: string
	toExternalId: string
}

export interface MigrationJob {
	id: string
	running: boolean
	cancelled: boolean
	total: number
	done: number
	failed: number
	items: MigrationItem[]
}

const MIGRATION_JOB = `id running cancelled total done failed
	items { mediaId title state error newMediaId fromExtensionId fromExternalId toExtensionId toExternalId }`

const METADATA_FIELDS = `mediaId provider providerId url coverUrl malId malUrl confidence locked matchedAt`

const LIST_ITEM_FIELDS = `
	id extensionId extensionName externalId contentType title inLibrary
	thumbnailUrl status extensionRemovedAt addedAt sourceName
	unreadCount bookmarkCount: bookmarkedCount downloadCount: downloadedCount chapterCount
	latestChapter { number uploadedAt }
	metadata { coverUrl }
	trackLinks {
		id mediaId trackerKey remoteId title url
		status statusName lastChapterRead totalChapters score
	}
	folders { id }
`

async function fetchLibraryEntries(
	operationName: "Library" | "OrphanedDownloads",
	filter: Record<string, unknown>,
): Promise<LibraryEntry[]> {
	const server = baseUrl()
	const withChaptersSyncedAt = chaptersSyncedAtSupport.get(server) !== false
	const query = (includeSyncTime: boolean) => `query ${operationName}($filter: LibraryFilter, $limit: Int, $offset: Int) {
		library(filter: $filter, limit: $limit, offset: $offset) {
			hasMore
			items { ${LIST_ITEM_FIELDS} ${includeSyncTime ? "chaptersSyncedAt" : ""} }
		}
	}`
	try {
		const entries = await allLibraryPages<LibraryEntry>(query(withChaptersSyncedAt), { filter })
		if (withChaptersSyncedAt) chaptersSyncedAtSupport.set(server, true)
		return entries
	} catch (e) {
		if (!withChaptersSyncedAt || !isValidationError(e)) throw e
		chaptersSyncedAtSupport.set(server, false)
		return allLibraryPages<LibraryEntry>(query(false), { filter })
	}
}

export const library = {
	async downloadFolderPath(mediaId: string): Promise<string | null> {
		const server = baseUrl()
		const response = await fetch(
			`${server}/api/library/download-folder-path/${encodeURIComponent(mediaId)}`,
			{ method: 'GET', headers: authHeaders(), cache: 'no-store' },
		)
		if (response.status === 401) {
			handleUnauthorized(server)
			throw new AuthRequiredError()
		}
		if (!response.ok) {
			throw new Error(`Download folder lookup failed: HTTP ${response.status}`)
		}
		const payload = await response.json().catch(() => null) as { folderPath?: unknown } | null
		if (!payload || typeof payload !== 'object' || !('folderPath' in payload)) {
			throw new Error('Download folder lookup returned an invalid response')
		}
		return typeof payload.folderPath === 'string' && payload.folderPath.length > 0
			? payload.folderPath
			: null
	},
	library(contentType?: ContentType): Promise<LibraryEntry[]> {
		return fetchLibraryEntries("Library", { ...(contentType ? { contentType } : {}), inLibrary: true })
	},

	/**
	 * Lightweight rows for extension counts and catalogs. Keep detail fields out:
	 * LIST_ITEM_FIELDS deliberately omits synopsis, author and artist text because
	 * library cards do not display them; detail queries still fetch them on demand.
	 */
	async extensionLibrary(contentType?: ContentType): Promise<ExtensionLibraryEntry[]> {
		const server = baseUrl();
		const includeSources = sourcesSupport.get(server) !== false;
		const query = (withSources: boolean) => allLibraryPages<ExtensionLibraryEntry>(
			`query ExtensionLibrary($filter: LibraryFilter, $limit: Int, $offset: Int) {
				library(filter: $filter, limit: $limit, offset: $offset) {
					hasMore
					items {
						id title contentType thumbnailUrl unreadCount
						downloadCount: downloadedCount
						source { id displayName }
						${withSources ? "sources { id kind extensionId sourceId extensionName extensionLang packageName externalId available extensionRemovedAt }" : ""}
					}
				}
			}` ,
			{ filter: contentType ? { contentType } : undefined },
		);
		try {
			const entries = await query(includeSources);
			if (includeSources) sourcesSupport.set(server, true);
			return entries;
		} catch (error) {
			if (!includeSources || !isValidationError(error)) throw error;
			sourcesSupport.set(server, false);
			return query(false);
		}
	},
	orphanedDownloads(contentType?: ContentType): Promise<LibraryEntry[]> {
		return fetchLibraryEntries("OrphanedDownloads", { ...(contentType ? { contentType } : {}), inLibrary: false, downloadedOnly: true })
	},

	async rescanLocalMedia(): Promise<Array<{ id: string; title: string; contentType: ContentType; chapterCount: number }>> {
		const data = await gql<{ rescanLocalMedia: Array<{ id: string; title: string; contentType: ContentType; chapterCount: number }> }>(
			`mutation RescanLocalMedia {
				rescanLocalMedia { id title contentType inLibrary chapterCount thumbnailUrl }
			}`,
			undefined,
			baseUrl()
		)
		return data.rescanLocalMedia
	},

	async renameLocalSeries(mediaId: string, newTitle: string): Promise<boolean> {
		await gql<{ renameLocalSeries: { id: string } }>(
			`mutation RenameLocalSeries($mediaId: ID!, $newTitle: String!) {
				renameLocalSeries(mediaId: $mediaId, newTitle: $newTitle) { id }
			}`,
			{ mediaId, newTitle },
			baseUrl()
		)
		return true
	},

	async deleteLocalSeries(mediaId: string): Promise<boolean> {
		const data = await gql<{ deleteLocalSeries: boolean }>(
			`mutation DeleteLocalSeries($mediaId: ID!) {
				deleteLocalSeries(mediaId: $mediaId)
			}`,
			{ mediaId },
			baseUrl()
		)
		return data.deleteLocalSeries
	},

	async libraryEntry(id: string): Promise<LibraryEntry | null> {
		const server = baseUrl()
		const withSources = sourcesSupport.get(server) !== false
		try {
			const entry = await this.queryLibraryEntry(id, withSources)
			if (withSources) sourcesSupport.set(server, true)
			return entry
		} catch (e) {
			if (!withSources || !isValidationError(e)) throw e
			sourcesSupport.set(server, false)
			return this.queryLibraryEntry(id, false)
		}
	},

	supportsSources(): boolean {
		return sourcesSupport.get(baseUrl()) === true
	},

	/**
	 * Loads only the attached source rows for one title. Used by diagnostics when
	 * the original source is gone, avoiding a full media query with every chapter.
	 * Returns null when the connected Tsunagu predates media.sources.
	 */
	async mediaSources(mediaId: string): Promise<MediaSource[] | null> {
		const server = baseUrl()
		if (mediaSourcesSupport.get(server) === false) return null
		try {
			const data = await gql<{ media: { sources: MediaSource[] } | null }>(
				`query MediaSources($id: ID!) {
					media(id: $id) { sources { ${SOURCE_FIELDS} } }
				}`,
				{ id: mediaId },
				server,
			)
			mediaSourcesSupport.set(server, true)
			return data.media?.sources ?? []
		} catch (e) {
			if (!isValidationError(e)) throw e
			mediaSourcesSupport.set(server, false)
			return null
		}
	},

	async queryLibraryEntry(id: string, withSources: boolean): Promise<LibraryEntry | null> {
		const data = await gql<{ media: LibraryEntry | null }>(
			`query Media($id: ID!) {
				media(id: $id) {
					id extensionId extensionName externalId contentType title inLibrary
					thumbnailUrl hasCoverOverride description status author artist genres tags extensionRemovedAt addedAt sourceName
					unreadCount downloadCount: downloadedCount downloadFolderPath
					source { id repositoryId packageName name displayName version contentType lang iconUrl isNsfw supportsLatest apkUrl jarUrl jarPath installed enabled discoveredAt installedAt installedVersion needsUpdate }
					readingProgress {
						id mediaId chapterId progress completed positionSeconds durationSeconds updatedAt
					}
					folders { id name kind systemKey parentFolderId sortOrder includeInUpdate includeInDownload }
					trackLinks {
						id mediaId trackerKey remoteId title url
						status statusName lastChapterRead totalChapters score
						startedAt finishedAt private lastSyncedAt
					}
					metadata { ${METADATA_FIELDS} }
					${withSources ? `sources { ${SOURCE_FIELDS} } names { name origin kind }` : ''}
				}
			}`,
			{ id },
			baseUrl()
		)
		return data.media
	},

	async setInLibrary(mediaId: string, inLibrary: boolean): Promise<LibraryEntry> {
		const data = await gql<{ setInLibrary: LibraryEntry }>(
			`mutation SetInLibrary($mediaId: ID!, $inLibrary: Boolean!) {
				setInLibrary(mediaId: $mediaId, inLibrary: $inLibrary) {
					id extensionId extensionName externalId contentType title thumbnailUrl description status addedAt
					unreadCount downloadCount: downloadedCount
					source { id repositoryId packageName name displayName version contentType lang iconUrl isNsfw supportsLatest apkUrl jarUrl jarPath installed enabled discoveredAt installedAt installedVersion needsUpdate }
				}
			}`,
			{ mediaId, inLibrary },
			baseUrl()
		)
		return data.setInLibrary
	},

	addToLibrary(mediaId: string): Promise<LibraryEntry> {
		return this.setInLibrary(mediaId, true)
	},

	async startMigration(items: MigrationItemInput[]): Promise<MigrationJob | null> {
		try {
			const data = await gql<{ startMigration: MigrationJob }>(
				`mutation StartMigration($items: [MigrationItemInput!]!) { startMigration(items: $items) { ${MIGRATION_JOB} } }`,
				{ items },
				baseUrl(),
			)
			return data.startMigration
		} catch (e) {
			if (e instanceof GraphQLError && e.code === 'GRAPHQL_VALIDATION_FAILED') return null
			throw e
		}
	},

	async migrationJob(): Promise<MigrationJob | null> {
		try {
			const data = await gql<{ migrationJob: MigrationJob | null }>(`query MigrationJob { migrationJob { ${MIGRATION_JOB} } }`, undefined, baseUrl())
			return data.migrationJob
		} catch (e) {
			if (e instanceof GraphQLError && e.code === 'GRAPHQL_VALIDATION_FAILED') return null
			throw e
		}
	},

	async cancelMigration(): Promise<void> {
		await gql(`mutation CancelMigration { cancelMigration { id } }`, undefined, baseUrl())
	},

	async cancelMigrationItem(mediaId: string): Promise<MigrationJob | null> {
		const data = await gql<{ cancelMigration: MigrationJob | null }>(
			`mutation CancelMigrationItem($mediaId: ID!) {
				cancelMigration(mediaId: $mediaId) { ${MIGRATION_JOB} }
			}`,
			{ mediaId },
			baseUrl(),
		)
		return data.cancelMigration
	},

	async migrateMedia(fromMediaId: string, toExtensionId: string, toExternalId: string): Promise<LibraryEntry> {
		const data = await gql<{ migrateMedia: LibraryEntry }>(
			`mutation MigrateMedia($fromMediaId: ID!, $toExtensionId: ID!, $toExternalId: String!) {
				migrateMedia(fromMediaId: $fromMediaId, toExtensionId: $toExtensionId, toExternalId: $toExternalId) {
					id extensionId extensionName externalId contentType title thumbnailUrl description status addedAt
					unreadCount downloadCount: downloadedCount
					chapters { id number }
					source { id repositoryId packageName name displayName version contentType lang iconUrl isNsfw supportsLatest apkUrl jarUrl jarPath installed enabled discoveredAt installedAt installedVersion needsUpdate }
				}
			}`,
			{ fromMediaId, toExtensionId, toExternalId },
			baseUrl()
		)
		return data.migrateMedia
	},

	async addMediaSource(mediaId: string, extensionId: string, externalId: string, makeActive = false, force = false): Promise<LibraryEntry> {
		const data = await gql<{ addMediaSource: LibraryEntry }>(
			`mutation AddMediaSource($mediaId: ID!, $extensionId: ID!, $externalId: String!, $makeActive: Boolean, $force: Boolean) {
				addMediaSource(mediaId: $mediaId, extensionId: $extensionId, externalId: $externalId, makeActive: $makeActive, force: $force) { id }
			}`,
			{ mediaId, extensionId, externalId, makeActive, force },
			baseUrl(),
		)
		return data.addMediaSource
	},

	async setActiveMediaSource(sourceId: string): Promise<void> {
		await gql(`mutation SetActiveMediaSource($sourceId: ID!) { setActiveMediaSource(sourceId: $sourceId) { id } }`, { sourceId }, baseUrl())
	},

	async reorderMediaSources(mediaId: string, sourceIds: string[]): Promise<void> {
		await gql(
			`mutation ReorderMediaSources($mediaId: ID!, $sourceIds: [ID!]!) { reorderMediaSources(mediaId: $mediaId, sourceIds: $sourceIds) { id } }`,
			{ mediaId, sourceIds },
			baseUrl(),
		)
	},

	async removeMediaSource(sourceId: string): Promise<void> {
		await gql(`mutation RemoveMediaSource($sourceId: ID!) { removeMediaSource(sourceId: $sourceId) { id } }`, { sourceId }, baseUrl())
	},

	async splitMediaSource(sourceId: string): Promise<string> {
		const data = await gql<{ splitMediaSource: { id: string } }>(
			`mutation SplitMediaSource($sourceId: ID!) { splitMediaSource(sourceId: $sourceId) { id } }`,
			{ sourceId },
			baseUrl(),
		)
		return data.splitMediaSource.id
	},

	async mergeMedia(intoMediaId: string, fromMediaId: string, force = false): Promise<void> {
		await gql(
			`mutation MergeMedia($intoMediaId: ID!, $fromMediaId: ID!, $force: Boolean) { mergeMedia(intoMediaId: $intoMediaId, fromMediaId: $fromMediaId, force: $force) { id } }`,
			{ intoMediaId, fromMediaId, force },
			baseUrl(),
		)
	},

	async duplicateTitles(mediaId: string, limit = 10): Promise<DuplicateTitle[]> {
		const data = await gql<{ duplicateTitles: { media: { id: string; title: string }; certain: boolean; score: number }[] }>(
			`query DuplicateTitles($mediaId: ID!, $limit: Int) { duplicateTitles(mediaId: $mediaId, limit: $limit) { media { id title } certain score } }`,
			{ mediaId, limit },
			baseUrl(),
		)
		return data.duplicateTitles.map(d => ({ mediaId: d.media.id, title: d.media.title, certain: d.certain, score: d.score }))
	},

	async duplicateSuggestions(limit = 100): Promise<DuplicatePair[] | null> {
		try {
			const data = await gql<{ duplicateSuggestions: DuplicatePair[] }>(
				`query DuplicateSuggestions($limit: Int) {
					duplicateSuggestions(limit: $limit) {
						a { id title contentType extensionId externalId extensionName sourceName thumbnailUrl names { name origin kind } }
						b { id title contentType extensionId externalId extensionName sourceName thumbnailUrl names { name origin kind } }
						certain
					}
				}`,
				{ limit },
				baseUrl(),
			)
			return data.duplicateSuggestions
		} catch (e) {
			// Older Tsunagu builds don't expose duplicate suggestions yet.
			if (isValidationError(e)) return null
			throw e
		}
	},

	async dismissDuplicate(mediaId: string, otherMediaId: string): Promise<void> {
		await gql(
			`mutation DismissDuplicate($mediaId: ID!, $otherMediaId: ID!) { dismissDuplicate(mediaId: $mediaId, otherMediaId: $otherMediaId) }`,
			{ mediaId, otherMediaId },
			baseUrl(),
		)
	},

	/**
	 * Reads the chapters already stored by Tsunagu without triggering source sync.
	 * Keep this separate from media(id): the Media.chapters resolver can fail while
	 * syncing an extension and GraphQL then rejects the whole non-null Media payload.
	 */
	async chapters(mediaId: string, source?: { extensionId: string; externalId: string }): Promise<Chapter[]> {
		const data = await gql<{ chapters: Chapter[] }>(
			`query Chapters($mediaId: ID!, $extensionId: ID, $externalId: String) {
					chapters(mediaId: $mediaId, extensionId: $extensionId, externalId: $externalId) {
						id mediaId externalId title number scanlator sourceOrder uploadedAt completed downloaded pageCount pdfSource
						readingProgress { id mediaId chapterId progress completed positionSeconds durationSeconds updatedAt }
					}
				}`,
			{ mediaId, extensionId: source?.extensionId ?? null, externalId: source?.externalId ?? null },
			baseUrl()
		)
		return data.chapters
	},

	async syncChapters(libraryEntryId: string): Promise<Chapter[]> {
		const data = await gql<{ syncChapters: Chapter[] }>(
			`mutation SyncChapters($mediaId: ID!) {
				syncChapters(mediaId: $mediaId) {
					id mediaId externalId title number scanlator sourceOrder uploadedAt completed downloaded pageCount pdfSource
						readingProgress { id mediaId chapterId progress completed positionSeconds durationSeconds updatedAt }
				}
			}`,
			{ mediaId: libraryEntryId },
			baseUrl()
		)
		return data.syncChapters
	},

	async removeFromLibrary(mediaId: string): Promise<boolean> {
		await this.setInLibrary(mediaId, false)
		return true
	},

	async refreshMetadata(libraryEntryId: string, syncChapters: boolean = false): Promise<LibraryEntry> {
		const data = await gql<{ refreshMetadata: LibraryEntry }>(
			`mutation RefreshMetadata($mediaId: ID!, $syncChapters: Boolean) {
				refreshMetadata(mediaId: $mediaId, syncChapters: $syncChapters) {
					id extensionId extensionName externalId contentType title
					thumbnailUrl description status author artist extensionRemovedAt addedAt
					unreadCount downloadCount: downloadedCount
					source { id repositoryId packageName name displayName version contentType lang iconUrl isNsfw supportsLatest apkUrl jarUrl jarPath installed enabled discoveredAt installedAt installedVersion needsUpdate }
				}
			}`,
			{ mediaId: libraryEntryId, syncChapters },
			baseUrl()
		)
		return data.refreshMetadata
	},

	async setMediaCover(mediaId: string, url: string | null): Promise<{ id: string; thumbnailUrl: string | null }> {
		const data = await gql<{ setMediaCover: { id: string; thumbnailUrl: string | null } }>(
			`mutation SetMediaCover($mediaId: ID!, $url: String) {
				setMediaCover(mediaId: $mediaId, url: $url) { id thumbnailUrl }
			}`,
			{ mediaId, url },
			baseUrl()
		)
		return data.setMediaCover
	},

	async refetchMediaCover(mediaId: string): Promise<{ id: string; thumbnailUrl: string | null }> {
		const data = await gql<{ refetchMediaCover: { id: string; thumbnailUrl: string | null } }>(
			`mutation RefetchMediaCover($mediaId: ID!) {
				refetchMediaCover(mediaId: $mediaId) { id thumbnailUrl }
			}`,
			{ mediaId },
			baseUrl()
		)
		return data.refetchMediaCover
	},

	async searchMetadata(query: string, contentType?: ContentType | null): Promise<MetadataCandidate[]> {
		const data = await gql<{ searchMetadata: MetadataCandidate[] }>(
			`query SearchMetadata($query: String!, $contentType: ContentType!) {
				searchMetadata(query: $query, contentType: $contentType) {
					provider providerId title url coverUrl description status genres startYear
				}
			}`,
			{ query, contentType: contentType ?? 'MANGA' },
			baseUrl()
		)
		return data.searchMetadata
	},

	async applyMetadataMatch(mediaId: string, providerId: string, provider: string): Promise<MediaMetadata | null> {
		const data = await gql<{ applyMetadataMatch: { metadata: MediaMetadata | null } }>(
			`mutation ApplyMetadataMatch($mediaId: ID!, $providerId: String!, $provider: String) {
				applyMetadataMatch(mediaId: $mediaId, providerId: $providerId, provider: $provider) {
					id metadata { ${METADATA_FIELDS} }
				}
			}`,
			{ mediaId, providerId, provider },
			baseUrl()
		)
		return data.applyMetadataMatch.metadata
	},

	async refreshMetadataMatch(mediaId: string): Promise<MediaMetadata | null> {
		const data = await gql<{ refreshMetadataMatch: { metadata: MediaMetadata | null } }>(
			`mutation RefreshMetadataMatch($mediaId: ID!) {
				refreshMetadataMatch(mediaId: $mediaId) {
					id metadata { ${METADATA_FIELDS} }
				}
			}`,
			{ mediaId },
			baseUrl()
		)
		return data.refreshMetadataMatch.metadata
	},

	async unlinkMetadata(mediaId: string): Promise<boolean> {
		const data = await gql<{ unlinkMetadata: boolean }>(
			`mutation UnlinkMetadata($mediaId: ID!) {
				unlinkMetadata(mediaId: $mediaId)
			}`,
			{ mediaId },
			baseUrl()
		)
		return !!data.unlinkMetadata
	},
}
