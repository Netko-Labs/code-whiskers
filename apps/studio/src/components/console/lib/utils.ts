import { z } from 'zod'
import { areSingleKeys } from '@/shared/single-keys'
import { READ_NEWS_MAX, SIDEBAR_QUERY } from './constants'
import type { KeysAtHand, ShortcutGroup } from './types'

/** Whatever a browser kept under the key: another version's shape reads as nothing kept. */
export function parseReadNews(raw: string | null): string[] {
  try {
    const kept: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(kept) ? kept.filter((entry) => typeof entry === 'string') : []
  } catch {
    return []
  }
}

/** The same for comments that were typed and not posted. */
export function parseDrafts(raw: string | null): Record<string, string> {
  try {
    return z.record(z.string(), z.string()).parse(JSON.parse(raw ?? '{}'))
  } catch {
    return {}
  }
}

/** Newest last, and only so many: a mark older than the list can show has no use. */
export function withReadNews(kept: string[], news: string[]): string[] {
  return [...new Set([...kept.filter((entry) => !news.includes(entry)), ...news])].slice(
    -READ_NEWS_MAX,
  )
}

/** Whether this window has room for the sidebar, which is then there to be folded. */
export const hasSidebar = (): boolean => window.matchMedia(SIDEBAR_QUERY).matches

/** The keys that do something in this window. */
export function shortcutsThatWork(
  groups: ShortcutGroup[],
  { isFoldable, hasSingleKeys }: KeysAtHand,
): ShortcutGroup[] {
  return groups
    .map(({ title, entries }) => ({
      title,
      entries: entries.flatMap((entry) => {
        const keys = hasSingleKeys || !areSingleKeys(entry.keys) ? entry.keys : entry.otherwise
        return keys && (isFoldable || !entry.needsSidebar) ? [{ ...entry, keys }] : []
      }),
    }))
    .filter(({ entries }) => entries.length > 0)
}
