import { useNavigate, useSearch } from '@tanstack/react-router'
import { useDebouncedText } from '@/shared/debounced-text'
import type { ListWords } from '../types'

/**
 * The search field of a list that is loaded whole: the rows narrow with every letter, and the
 * address keeps the words, so a reload and Back show the same rows.
 */
export function useListSearch(): ListWords {
  const navigate = useNavigate()
  const words = useSearch({ strict: false, select: ({ q }) => q ?? '' })
  return useDebouncedText(
    words,
    (q) =>
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, q: q || undefined }),
        replace: true,
      }),
  )
}
