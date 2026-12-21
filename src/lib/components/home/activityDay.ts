import type { ReadSession } from '#lib/types/history.ts'

export interface ActivityDayChapter {
  chapterId: string
  chapterName: string
  endPage: number
  chaptersRead: number
  durationMs: number
  endedAt: number
}

export interface ActivityDayWork {
  mangaId: string
  mangaTitle: string
  thumbnailUrl: string
  contentType: ReadSession['contentType']
  chaptersRead: number
  durationMs: number
  latestChapterId: string
  latestChapterName: string
  latestEndedAt: number
  chapters: ActivityDayChapter[]
}

export function localDayRange(date: string): { after: string; before: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Expected a YYYY-MM-DD date')
  const start = new Date(`${date}T00:00:00`)
  const localKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (!Number.isFinite(start.getTime()) || localKey(start) !== date) throw new Error('Invalid local calendar date')
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { after: start.toISOString(), before: end.toISOString() }
}

export function groupActivityDaySessions(sessions: ReadSession[]): ActivityDayWork[] {
  const works = new Map<string, ActivityDayWork>()
  const chapterMaps = new Map<string, Map<string, ActivityDayChapter>>()

  for (const session of sessions) {
    let work = works.get(session.mangaId)
    if (!work) {
      work = {
        mangaId: session.mangaId, mangaTitle: session.mangaTitle, thumbnailUrl: session.thumbnailUrl,
        contentType: session.contentType, chaptersRead: 0, durationMs: 0,
        latestChapterId: session.endChapterId, latestChapterName: session.endChapterName,
        latestEndedAt: session.endedAt, chapters: [],
      }
      works.set(session.mangaId, work)
      chapterMaps.set(session.mangaId, new Map())
    }

    const chaptersRead = Math.max(1, Math.floor(session.chaptersSpanned || 1))
    work.chaptersRead += chaptersRead
    work.durationMs += Math.max(0, session.durationMs)
    if (session.endedAt > work.latestEndedAt) {
      work.latestEndedAt = session.endedAt
      work.latestChapterId = session.endChapterId
      work.latestChapterName = session.endChapterName
    }

    const chapterId = session.endChapterId || `session:${session.id}`
    const chapterMap = chapterMaps.get(session.mangaId)!
    let chapter = chapterMap.get(chapterId)
    if (!chapter) {
      chapter = {
        chapterId: session.endChapterId, chapterName: session.endChapterName, endPage: session.endPage,
        chaptersRead: 0, durationMs: 0, endedAt: session.endedAt,
      }
      chapterMap.set(chapterId, chapter)
    }
    chapter.chaptersRead += chaptersRead
    chapter.durationMs += Math.max(0, session.durationMs)
    chapter.endPage = Math.max(chapter.endPage, session.endPage)
    chapter.endedAt = Math.max(chapter.endedAt, session.endedAt)
  }

  for (const [mangaId, work] of works) work.chapters = [...chapterMaps.get(mangaId)!.values()].sort((a, b) => b.endedAt - a.endedAt)
  return [...works.values()].sort((a, b) => b.latestEndedAt - a.latestEndedAt)
}
