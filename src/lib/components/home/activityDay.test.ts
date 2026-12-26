import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupActivityDaySessions, groupActivityMonthSessions, localDayRange, localMonthRange } from './activityDay.ts'
import type { ReadSession } from '#lib/types/history.ts'

function session(patch: Partial<ReadSession> = {}): ReadSession {
  return {
    id: 's1', mangaId: 'm1', mangaTitle: 'Title A', thumbnailUrl: 'cover-a',
    startChapterId: 'c1', startChapterName: 'Chapter 1', endChapterId: 'c2',
    endChapterName: 'Chapter 2', startPage: 1, endPage: 18, startedAt: 1_000,
    endedAt: 2_000, durationMs: 60_000, chaptersSpanned: 2, contentType: 'MANGA', ...patch,
  }
}

test('daily sessions are grouped by title and chapter with totals preserved', () => {
  const works = groupActivityDaySessions([
    session({ id: 'old', endedAt: 2_000 }),
    session({ id: 'new', endedAt: 4_000, endChapterId: 'c3', endChapterName: 'Chapter 3', chaptersSpanned: 1, durationMs: 30_000 }),
    session({ id: 'other', mangaId: 'm2', mangaTitle: 'Title B', endedAt: 3_000, chaptersSpanned: 1 }),
  ])
  assert.equal(works.length, 2)
  assert.equal(works[0].mangaId, 'm1')
  assert.equal(works[0].chaptersRead, 3)
  assert.equal(works[0].durationMs, 90_000)
  assert.equal(works[0].latestChapterName, 'Chapter 3')
  assert.deepEqual(works[0].chapters.map(c => c.chapterId), ['c3', 'c2'])
  assert.equal(works[1].mangaId, 'm2')
})

test('chapter groups aggregate repeated sessions without losing their chapter count', () => {
  const work = groupActivityDaySessions([
    session({ id: 'one', chaptersSpanned: 1, endedAt: 1_000 }),
    session({ id: 'two', chaptersSpanned: 2, endedAt: 2_000, durationMs: 90_000 }),
  ])[0]
  assert.equal(work.chaptersRead, 3)
  assert.equal(work.chapters.length, 1)
  assert.equal(work.chapters[0].chaptersRead, 3)
  assert.equal(work.chapters[0].durationMs, 150_000)
})

test('local day boundaries remain consecutive local midnights', () => {
  const range = localDayRange('2026-12-21')
  const start = new Date(range.after), end = new Date(range.before)
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  assert.equal(key(start), '2026-12-21')
  assert.equal(start.getHours(), 0)
  assert.equal(key(end), '2026-12-22')
  assert.equal(end.getHours(), 0)
})

test('invalid local dates are rejected before a server request', () => {
  assert.throws(() => localDayRange('2026-02-30'))
  assert.throws(() => localDayRange('21/12/2026'))
})


test('local month boundaries use consecutive local midnights across the year boundary', () => {
  const range = localMonthRange('2026-12')
  const start = new Date(range.after), end = new Date(range.before)
  assert.equal(start.getFullYear(), 2026)
  assert.equal(start.getMonth(), 11)
  assert.equal(start.getDate(), 1)
  assert.equal(start.getHours(), 0)
  assert.equal(end.getFullYear(), 2027)
  assert.equal(end.getMonth(), 0)
  assert.equal(end.getDate(), 1)
  assert.equal(end.getHours(), 0)
})

test('month history groups sessions by local date and preserves work/chapter totals', () => {
  const dec31 = new Date(2026, 11, 31, 23, 30).getTime()
  const dec30 = new Date(2026, 11, 30, 18, 0).getTime()
  const days = groupActivityMonthSessions([
    session({ id: 'late', endedAt: dec31, chaptersSpanned: 2, durationMs: 120_000 }),
    session({ id: 'early', endedAt: dec30, chaptersSpanned: 1, durationMs: 60_000 }),
  ])
  assert.equal(days.length, 2)
  assert.equal(days[0].date, '2026-12-31')
  assert.equal(days[0].chapterCount, 2)
  assert.equal(days[0].works[0].chapters[0].endedAt, dec31)
  assert.equal(days[1].date, '2026-12-30')
  assert.equal(days[1].durationMs, 60_000)
})

test('invalid month values are rejected before a server request', () => {
  assert.throws(() => localMonthRange('2026-13'))
  assert.throws(() => localMonthRange('2026/12'))
})
