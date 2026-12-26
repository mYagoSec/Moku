import { gql, baseUrl } from './gql'
import { GraphQLError } from '#lib/graphql/client.ts'
import type { SearchResponse, SourceDetails, PreviewChapter, RecentChapter, FilterNode, FilterInput, SourcePreference, MangaInfo, LibraryEntry, LibraryUpdateStatus, LibraryUpdateTrigger } from '#lib/server-adapters/types.ts'
import { buildFilterNodeSelectionSet, hasFilterNodesBeyondQueryDepth, normalizeFilterNodes, FILTER_NODE_MAX_GROUP_DEPTH } from './filterQuery.ts'

const resolvedMediaSourcesSupport = new Map<string, boolean>()
const searchMediaSourcesSupport = new Map<string, boolean>()

function isValidationError(e: unknown): boolean {
	return e instanceof GraphQLError && e.code === 'GRAPHQL_VALIDATION_FAILED'
}

type SearchResponseField = 'search' | 'popularManga' | 'localSourceSearch' | 'latestUpdates'

const SEARCH_SOURCE_STATS_FIELDS = 'sources { extensionId externalId chapterCount chaptersSyncedAt }'

async function fetchSearchResponse(
	field: SearchResponseField,
	buildQuery: (includeSourceStats: boolean) => string,
	variables: Record<string, unknown>,
	signal?: AbortSignal,
): Promise<SearchResponse> {
	const server = baseUrl()
	const includeSourceStats = searchMediaSourcesSupport.get(server) !== false
	const execute = (withSourceStats: boolean) =>
		gql<Record<SearchResponseField, SearchResponse>>(buildQuery(withSourceStats), variables, server, signal)

	try {
		const data = await execute(includeSourceStats)
		if (includeSourceStats) searchMediaSourcesSupport.set(server, true)
		return data[field]
	} catch (e) {
		if (!includeSourceStats || !isValidationError(e)) throw e
		searchMediaSourcesSupport.set(server, false)
		const data = await execute(false)
		return data[field]
	}
}

export const discovery = {
	/**
	 * Resolves a source entry and returns the complete detail-page model in one
	 * GraphQL round trip. This avoids resolving source metadata and then querying
	 * media(id) again for folders, progress, trackers and source variants.
	 */
	async resolveMediaEntry(extensionId: string, sourceEntryId: string, syncChapters = false): Promise<LibraryEntry | null> {
		const server = baseUrl()
		const withSources = resolvedMediaSourcesSupport.get(server) !== false
		const query = (includeSources: boolean) => gql<{ resolveMedia: LibraryEntry | null }>(
			`query ResolveMediaEntry($extensionId: ID!, $externalId: String!, $syncChapters: Boolean!) {
					resolveMedia(extensionId: $extensionId, externalId: $externalId, syncChapters: $syncChapters) {
						id extensionId extensionName externalId contentType title inLibrary
						thumbnailUrl hasCoverOverride description status author artist genres tags extensionRemovedAt addedAt sourceName
						unreadCount downloadCount: downloadedCount downloadFolderPath
						source { id repositoryId packageName name displayName version contentType lang iconUrl isNsfw supportsLatest apkUrl jarUrl jarPath installed enabled discoveredAt installedAt installedVersion needsUpdate }
						readingProgress { id mediaId chapterId progress completed positionSeconds durationSeconds updatedAt }
						folders { id name kind systemKey parentFolderId sortOrder includeInUpdate includeInDownload }
						trackLinks {
							id mediaId trackerKey remoteId title url status statusName lastChapterRead totalChapters score
							startedAt finishedAt private lastSyncedAt
						}
						metadata { mediaId provider providerId url coverUrl malId malUrl confidence locked matchedAt }
						${includeSources ? 'sources { id kind extensionId sourceId extensionName extensionIconUrl extensionLang packageName externalId title coverUrl active priority chapterCount available extensionRemovedAt chaptersSyncedAt addedAt } names { name origin kind }' : ''}
					}
				}`,
			{ extensionId, externalId: sourceEntryId, syncChapters },
			server
		)
		try {
			const entry = await query(withSources)
			if (withSources) resolvedMediaSourcesSupport.set(server, true)
			return entry.resolveMedia
		} catch (e) {
			if (!withSources || !isValidationError(e)) throw e
			resolvedMediaSourcesSupport.set(server, false)
			return (await query(false)).resolveMedia
		}
	},

	async mangaInfo(extensionId: string, sourceEntryId: string, includeChapters: boolean): Promise<MangaInfo> {
		const data = await gql<{ resolveMedia: MangaInfo }>(
			includeChapters
				? `query ResolveMedia($extensionId: ID!, $externalId: String!) {
					resolveMedia(extensionId: $extensionId, externalId: $externalId, syncChapters: true) {
						id extensionId externalId contentType title description thumbnailUrl
						status author artist genres tags inLibrary sourceName
						source { id displayName iconUrl }
						chapterCount unreadCount downloadCount: downloadedCount
						chapters { id mediaId externalId title number scanlator sourceOrder uploadedAt completed downloaded pageCount pdfSource }
					}
				}`
				: `query ResolveMedia($extensionId: ID!, $externalId: String!) {
					resolveMedia(extensionId: $extensionId, externalId: $externalId, syncChapters: false) {
						id extensionId externalId contentType title description thumbnailUrl
						status author artist genres tags inLibrary sourceName
						source { id displayName iconUrl }
						chapterCount unreadCount downloadCount: downloadedCount
					}
				}`,
			{ extensionId, externalId: sourceEntryId },
			baseUrl()
		)
		return data.resolveMedia
	},

	search(extensionId: string, query: string, page?: number, filters?: FilterInput[], signal?: AbortSignal): Promise<SearchResponse> {
		return fetchSearchResponse(
			'search',
			(includeSourceStats) => `query Search($extensionId: ID!, $query: String!, $page: Int, $filters: [FilterInput!]) {
				search(extensionId: $extensionId, query: $query, page: $page, filters: $filters) {
					results {
						id externalId title thumbnailUrl inLibrary status genres metadata { coverUrl } names { name origin kind }
						${includeSourceStats ? SEARCH_SOURCE_STATS_FIELDS : ''}
					}
					hasNextPage
				}
			}`,
			{ extensionId, query, page, filters },
			signal,
		)
	},

	popularManga(extensionId: string, page?: number, signal?: AbortSignal): Promise<SearchResponse> {
		return fetchSearchResponse(
			'popularManga',
			(includeSourceStats) => `query PopularManga($extensionId: ID!, $page: Int) {
				popularManga(extensionId: $extensionId, page: $page) {
					results {
						id externalId title thumbnailUrl inLibrary status genres metadata { coverUrl }
						${includeSourceStats ? SEARCH_SOURCE_STATS_FIELDS : ''}
					}
					hasNextPage
				}
			}`,
			{ extensionId, page },
			signal,
		)
	},

	localSourceSearch(query?: string, page?: number, signal?: AbortSignal): Promise<SearchResponse> {
		return fetchSearchResponse(
			'localSourceSearch',
			(includeSourceStats) => `query LocalSourceSearch($query: String, $page: Int) {
				localSourceSearch(query: $query, page: $page) {
					results {
						id externalId title thumbnailUrl inLibrary status genres metadata { coverUrl }
						${includeSourceStats ? SEARCH_SOURCE_STATS_FIELDS : ''}
					}
					hasNextPage
				}
			}`,
			{ query, page },
			signal,
		)
	},

	latestUpdates(extensionId: string, page?: number, signal?: AbortSignal): Promise<SearchResponse> {
		return fetchSearchResponse(
			'latestUpdates',
			(includeSourceStats) => `query LatestUpdates($extensionId: ID!, $page: Int) {
				latestUpdates(extensionId: $extensionId, page: $page) {
					results {
						id externalId title thumbnailUrl inLibrary status genres metadata { coverUrl }
						${includeSourceStats ? SEARCH_SOURCE_STATS_FIELDS : ''}
					}
					hasNextPage
				}
			}`,
			{ extensionId, page },
			signal,
		)
	},

	async sourcePreferences(extensionId: string): Promise<SourcePreference[]> {
		const data = await gql<{ sourcePreferences: SourcePreference[] }>(
			`query SourcePreferences($extensionId: ID!) {
				sourcePreferences(extensionId: $extensionId) {
					key title summary type entries entryValues currentValue defaultValue
				}
			}`,
			{ extensionId },
			baseUrl()
		)
		return data.sourcePreferences ?? []
	},

	async setSourcePreference(extensionId: string, key: string, value: string): Promise<SourcePreference[]> {
		const data = await gql<{ setSourcePreference: SourcePreference[] }>(
			`mutation SetSourcePreference($extensionId: ID!, $key: String!, $value: String!) {
				setSourcePreference(extensionId: $extensionId, key: $key, value: $value) {
					key title summary type entries entryValues currentValue defaultValue
				}
			}`,
			{ extensionId, key, value },
			baseUrl()
		)
		return data.setSourcePreference ?? []
	},

	async filterOptions(extensionId: string): Promise<FilterNode[]> {
		const data = await gql<{ filterOptions: unknown }>(
			`query FilterOptions($extensionId: ID!) {
				filterOptions(extensionId: $extensionId) {
					${buildFilterNodeSelectionSet()}
				}
			}`,
			{ extensionId },
			baseUrl()
		)
		// Check the raw response first: children at the depth boundary contain only
		// __typename and must be rejected before normalization parses incomplete nodes.
		if (hasFilterNodesBeyondQueryDepth(data.filterOptions)) {
			throw new Error(`Source filters contain more than ${FILTER_NODE_MAX_GROUP_DEPTH} nested groups. The server response was not truncated silently.`)
		}
		return normalizeFilterNodes(data.filterOptions)
	},

	async sourceDetails(extensionId: string, sourceEntryId: string): Promise<SourceDetails> {
		const m = await this.mangaInfo(extensionId, sourceEntryId, false)
		return {
			sourceEntryId: m.externalId,
			title:         m.title,
			description:   m.description,
			coverUrl:      m.thumbnailUrl,
			status:        m.status,
			authors:       m.author ? m.author.split(',').map(s => s.trim()).filter(Boolean) : [],
			artists:       m.artist ? m.artist.split(',').map(s => s.trim()).filter(Boolean) : [],
			genres:        m.genres,
			mediaId:       m.id,
		}
	},

	async previewChapters(extensionId: string, sourceEntryId: string): Promise<PreviewChapter[]> {
		const m = await this.mangaInfo(extensionId, sourceEntryId, true)
		return (m.chapters ?? []).map(c => ({
			externalId:  c.externalId,
			title:       c.title,
			number:      c.number,
			sourceOrder: c.sourceOrder,
			uploadedAt:  c.uploadedAt,
		}))
	},

	async recentChapters(since?: string, limit?: number): Promise<RecentChapter[]> {
		const data = await gql<{ recentChapters: Array<{ chapter: RecentChapter['chapter']; media: { id: string; title: string; thumbnailUrl: string | null; contentType: RecentChapter['contentType'] } }> }>(
			`query RecentChapters($since: Time, $limit: Int) {
				recentChapters(since: $since, limit: $limit) {
					chapter {
						id mediaId externalId title number scanlator sourceOrder uploadedAt completed downloaded
						readingProgress { progress completed }
					}
					media { id title thumbnailUrl contentType }
				}
			}`,
			{ since, limit },
			baseUrl()
		)
		return data.recentChapters.map(rc => ({
			chapter:               rc.chapter,
			mediaId:               rc.media.id,
			libraryEntryTitle:     rc.media.title,
			libraryEntryCoverPath: rc.media.thumbnailUrl,
			contentType:           rc.media.contentType,
		}))
	},

	async chapterUpdates(since?: string, limit?: number): Promise<RecentChapter[]> {
		type Row = { chapter: RecentChapter['chapter']; media: { id: string; title: string; thumbnailUrl: string | null; contentType: RecentChapter['contentType'] }; foundAt?: string | null }
		const query = (withFoundAt: boolean) => gql<{ chapterUpdates: Row[] }>(
			`query ChapterUpdates($since: Time, $limit: Int) {
				chapterUpdates(since: $since, limit: $limit) {
					chapter {
						id mediaId externalId title number scanlator sourceOrder uploadedAt completed downloaded
						readingProgress { progress completed }
					}
					media { id title thumbnailUrl contentType }
					${withFoundAt ? 'foundAt' : ''}
				}
			}`,
			{ since, limit },
			baseUrl()
		)
		// Older servers reject foundAt with a 422.
		const data = await query(true).catch((e: unknown) => {
			if (/foundAt|HTTP 422/.test(String(e))) return query(false)
			throw e
		})
		return data.chapterUpdates.map(rc => ({
			chapter:               rc.chapter,
			mediaId:               rc.media.id,
			libraryEntryTitle:     rc.media.title,
			libraryEntryCoverPath: rc.media.thumbnailUrl,
			contentType:           rc.media.contentType,
			foundAt:               rc.foundAt ?? null,
		}))
	},

	async startLibraryUpdate(folderId?: string, trigger: LibraryUpdateTrigger = 'MANUAL'): Promise<boolean> {
		const data = await gql<{ startLibraryUpdate: boolean }>(
			`mutation StartLibraryUpdate($folderId: ID, $trigger: LibraryUpdateTrigger) {
				startLibraryUpdate(folderId: $folderId, trigger: $trigger)
			}`,
			{ folderId, trigger },
			baseUrl()
		)
		return data.startLibraryUpdate
	},

	async libraryUpdateStatus(): Promise<LibraryUpdateStatus> {
		const data = await gql<{ libraryUpdateStatus: LibraryUpdateStatus }>(
			`query LibraryUpdateStatus {
				libraryUpdateStatus {
					running total done currentTitle newChapterCount failedTitles startedAt finishedAt
				}
			}`,
			undefined,
			baseUrl()
		)
		return data.libraryUpdateStatus
	},
}
