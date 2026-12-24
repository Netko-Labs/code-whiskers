import { useQuery } from '@tanstack/react-query'
import { whiskersReleasesQuery } from '@/integrations/whiskers'
import type { FilterSuggestions, RuleDraft } from '../types'
import { suggestionsOf } from '../utils'

/** Environments and releases to pick from; typing any other stays possible. */
export function useFilterSuggestions(draft: RuleDraft): FilterSuggestions {
  const { data = [] } = useQuery({ ...whiskersReleasesQuery(), retry: false })
  return suggestionsOf(data, draft)
}
