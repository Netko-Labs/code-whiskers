import { useDebouncedText } from '@/shared/debounced-text'
import { applyQuery, type LogsExplorerState, parseQueryText, wordsOf } from '../../../lib'
import type { LogsQuery } from '../types'

/** One field for text and for `key:value` filters. */
export function useLogsQuery({ search, update }: LogsExplorerState): LogsQuery {
  const [draft, setDraft] = useDebouncedText(
    search.q ?? '',
    (words) => update({ q: words || undefined }, { replace: true }),
    wordsOf,
  )
  const query = parseQueryText(draft)

  return {
    draft,
    setDraft,
    onEnter: query.tokens.length
      ? () => {
          update(applyQuery(search, query))
          setDraft(query.text)
        }
      : undefined,
  }
}
