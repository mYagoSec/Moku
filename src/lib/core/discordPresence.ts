import type { Manga } from '#lib/types/manga.ts'
import type { DiscordPresence } from '#lib/platform-adapters/types.ts'

export const DISCORD_FALLBACK_IMAGE = 'moku_logo'

function isPublicHttpsImageUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return false

    const hostname = url.hostname.toLowerCase().replace(/\.$/, '')
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.includes(':') ||
      /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)
    ) return false

    return true
  } catch {
    return false
  }
}

/** Prefer public HTTPS artwork; local proxy URLs and HTTP covers are not valid RPC assets. */
export function resolveDiscordCover(manga: Pick<Manga, 'metadata' | 'sources'>, preferredCover?: string | null): string {
  const activeSource = manga.sources?.find(source => source.active)?.coverUrl
  const candidates = [preferredCover, manga.metadata?.coverUrl, activeSource]
  return candidates.find(isPublicHttpsImageUrl) ?? DISCORD_FALLBACK_IMAGE
}

/**
 * A rejected remote artwork URL must not erase the useful reading information.
 * Retry with the built-in app asset while keeping title, chapter and elapsed time.
 */
export function buildDiscordReadingFallback(presence: DiscordPresence): DiscordPresence | null {
  if (!presence.details?.trim() || !presence.state?.trim()) return null
  return {
    ...presence,
    assets: {
      largeImage: DISCORD_FALLBACK_IMAGE,
      largeText: 'Moku',
    },
  }
}
