import { searchText } from '../console-routing'
import type { ListSearch } from './types'

export function parseListSearch(search: Record<string, unknown>): ListSearch {
  return { q: searchText(search.q) }
}
