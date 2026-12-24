import { READ_NEWS_MAX } from './constants'

/** Whatever a browser kept under the key: another version's shape reads as nothing kept. */
export function parseReadNews(raw: string | null): string[] {
  try {
    const kept: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(kept) ? kept.filter((entry) => typeof entry === 'string') : []
  } catch {
    return []
  }
}

/** Newest last, and only so many: a mark older than the list can show has no use. */
export function withReadNews(kept: string[], news: string[]): string[] {
  return [...new Set([...kept.filter((entry) => !news.includes(entry)), ...news])].slice(
    -READ_NEWS_MAX,
  )
}
