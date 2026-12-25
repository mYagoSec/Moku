import { platformService } from '#lib/platform-service/index.ts'
import { baseUrl }         from '#lib/server-adapters/tsunagu/gql.ts'
import { library as tsunaguLibrary } from '#lib/server-adapters/tsunagu/library.ts'
import { addToast }        from '#lib/state/notifications.svelte.ts'
import { t }               from '#lib/i18n/index.svelte.ts'
import type { Manga }      from '#lib/types/index.ts'

export function isLocalServer(): boolean {
  const url = baseUrl()
  try {
    const host = new URL(url).hostname
    // URL keeps the brackets on IPv6 hosts.
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1'
  } catch {
    return false
  }
}

export function canOpenFolder(): boolean {
  return platformService.isSupported('filesystem')
}

async function tryOpenPath(path: string): Promise<void> {
  if (!platformService.isSupported('filesystem')) {
    addToast({ kind: 'info', title: t('notices.files.desktopOnlyTitle'), body: t('notices.files.desktopOnlyBody') })
    return
  }
  try {
    await platformService.openPath(path)
  } catch {
    addToast({ kind: 'error', title: t('notices.files.openFailed'), body: path })
  }
}

export async function openMangaFolder(manga: Manga): Promise<void> {
  let folderPath = manga.downloadFolderPath ?? null
  if (!folderPath) {
    try {
      // Library rows no longer load this path for every title. Resolve it only
      // after the user asks to open the folder; this endpoint does not mark the
      // title as viewed or trigger chapter synchronization.
      folderPath = await tsunaguLibrary.downloadFolderPath(manga.id)
    } catch {
      addToast({ kind: 'error', title: t('notices.files.locateFailedTitle'), body: t('notices.files.locateFailedBody') })
      return
    }
  }
  if (!folderPath) {
    const hasDownloads = (manga.downloadCount ?? 0) > 0
    addToast(hasDownloads
      ? { kind: 'error', title: t('notices.files.locateFailedTitle'), body: t('notices.files.locateFailedBody') }
      : { kind: 'info', title: t('notices.files.nothingDownloadedTitle'), body: t('notices.files.nothingDownloadedBody') })
    return
  }
  await tryOpenPath(folderPath)
}

export async function openCustomFolder(path: string): Promise<void> {
  if (!path?.trim()) return
  await tryOpenPath(path)
}

// Opening a file hands it to whatever app claims its extension, which is often none.
export async function revealFile(path: string): Promise<void> {
  const dir = path.replace(/[\\/][^\\/]*$/, '')
  await openCustomFolder(dir || path)
}