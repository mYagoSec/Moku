import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildDiscordReadingFallback, resolveDiscordCover } from '#lib/core/discordPresence.ts'
import type { DiscordPresence } from '#lib/platform-adapters/types.ts'

test('prefers a public HTTPS metadata cover and falls back to the active source cover', () => {
  assert.equal(resolveDiscordCover({
    metadata: { coverUrl: 'https://cdn.example.test/title.jpg' },
    sources: [{ active: true, coverUrl: 'https://source.example.test/cover.jpg' }],
  } as never), 'https://cdn.example.test/title.jpg')

  assert.equal(resolveDiscordCover({
    metadata: { coverUrl: 'http://cdn.example.test/title.jpg' },
    sources: [{ active: true, coverUrl: 'https://source.example.test/cover.jpg' }],
  } as never), 'https://source.example.test/cover.jpg')
})

test("prefers the user's selected public cover over metadata and source artwork", () => {
  assert.equal(resolveDiscordCover({
    metadata: { coverUrl: 'https://cdn.example.test/metadata.jpg' },
    sources: [{ active: true, coverUrl: 'https://source.example.test/source.jpg' }],
  } as never, 'https://cdn.example.test/custom.jpg'), 'https://cdn.example.test/custom.jpg')

  assert.equal(resolveDiscordCover({
    metadata: { coverUrl: 'https://cdn.example.test/metadata.jpg' },
    sources: [{ active: true, coverUrl: 'https://source.example.test/source.jpg' }],
  } as never, 'http://127.0.0.1/custom.jpg'), 'https://cdn.example.test/metadata.jpg')
})

test('rejects local and non-HTTPS image URLs before sending them to Discord', () => {
  assert.equal(resolveDiscordCover({
    metadata: { coverUrl: 'http://cdn.example.test/title.jpg' },
    sources: [{ active: true, coverUrl: 'https://127.0.0.1/cover.jpg' }],
  } as never), 'moku_logo')
  assert.equal(resolveDiscordCover({
    metadata: { coverUrl: 'https://library.local/cover.jpg' },
    sources: [],
  } as never), 'moku_logo')
})

test('reading fallback preserves title, chapter, timestamps and buttons but removes remote images', () => {
  const presence: DiscordPresence = {
    details: 'Example Manga',
    state: 'Reading Chapter 42',
    timestamps: { start: 1234 },
    assets: {
      largeImage: 'https://cdn.example.test/cover.jpg',
      largeText: 'Example Manga',
      smallImage: 'https://cdn.example.test/logo.png',
      smallText: 'Moku',
      smallUrl: 'https://github.com/moku-project/Moku',
    },
    buttons: [{ label: 'GitHub', url: 'https://github.com/moku-project/Moku' }],
    activityType: 3,
    statusDisplayType: 2,
  }

  const fallback = buildDiscordReadingFallback(presence)
  assert.ok(fallback)
  assert.equal(fallback.details, 'Example Manga')
  assert.equal(fallback.state, 'Reading Chapter 42')
  assert.deepEqual(fallback.timestamps, { start: 1234 })
  assert.deepEqual(fallback.buttons, presence.buttons)
  assert.deepEqual(fallback.assets, { largeImage: 'moku_logo', largeText: 'Moku' })
})

test('browsing presence is not mistaken for a reading activity', () => {
  assert.equal(buildDiscordReadingFallback({ details: 'Browsing' }), null)
})
