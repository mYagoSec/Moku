import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { StorageInfo } from '#lib/server-adapters/types.ts'
import { legacyDownloadsFreeBytes, sameStoragePath } from './storageCompatibility.ts'

function storageInfo(overrides: Partial<StorageInfo> = {}): StorageInfo {
	return {
		usedBytes: 0,
		totalBytes: 1000,
		freeBytes: 640,
		mediaDir: '/data/media',
		categories: [{ key: 'downloads', label: 'Downloads', path: '/data/media', bytes: 0, fileCount: 0, clearable: false }],
		...overrides,
	}
}

test('sameStoragePath normalizes Windows drive paths and casing', () => {
	assert.equal(sameStoragePath('C:\\Moku\\Media\\', 'c:/moku/media'), true)
})

test('sameStoragePath normalizes Windows UNC paths and casing', () => {
	assert.equal(sameStoragePath('\\\\SERVER\\Share\\Media\\', '//server/share/media'), true)
})

test('sameStoragePath preserves a Windows drive root and keeps it distinct from drive-relative paths', () => {
	assert.equal(sameStoragePath('C:\\', 'c:/'), true)
	assert.equal(sameStoragePath('C:\\', 'c:'), false)
})

test('sameStoragePath preserves case sensitivity for POSIX paths', () => {
	assert.equal(sameStoragePath('/srv/Media', '/srv/media'), false)
	assert.equal(sameStoragePath('/srv/media/', '/srv/media'), true)
})

test('sameStoragePath rejects absent or blank paths', () => {
	assert.equal(sameStoragePath(undefined, '/data/media'), false)
	assert.equal(sameStoragePath('/data/media', '  '), false)
})

test('legacy servers reuse freeBytes when Downloads and Media paths match', () => {
	assert.equal(legacyDownloadsFreeBytes(storageInfo()), 640)
})

test('legacy servers do not guess capacity when Downloads has a distinct path', () => {
	const info = storageInfo({
		categories: [{ key: 'downloads', label: 'Downloads', path: '/mnt/downloads', bytes: 0, fileCount: 0, clearable: false }],
	})
	assert.equal(legacyDownloadsFreeBytes(info), null)
})

test('legacy servers do not guess capacity when either path is unavailable', () => {
	assert.equal(legacyDownloadsFreeBytes(storageInfo({ mediaDir: undefined })), null)
	assert.equal(legacyDownloadsFreeBytes(storageInfo({ categories: [] })), null)
})
