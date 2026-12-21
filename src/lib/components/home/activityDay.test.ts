import { test } from 'node:test'
import assert from 'node:assert/strict'
import { groupActivityDaySessions, localDayRange } from './activityDay.ts'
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
