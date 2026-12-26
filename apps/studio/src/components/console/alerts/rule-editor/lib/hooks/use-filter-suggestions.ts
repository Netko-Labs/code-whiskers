import { useQuery } from '@tanstack/react-query'
import { whiskersProjectEnvironmentsQuery, whiskersReleasesQuery } from '@/integrations/whiskers'
import type { FilterSuggestions, RuleDraft } from '../types'
import { suggestionsOf } from '../utils'

/** Environments and releases to pick from; typing any other stays possible. */
export function useFilterSuggestions(draft: RuleDraft): FilterSuggestions {
  const { data: reports } = useQuery({ ...whiskersProjectEnvironmentsQuery(), retry: false })
  const { data: releases = [] } = useQuery({ ...whiskersReleasesQuery(), retry: false })
  return suggestionsOf(releases, reports ?? [], draft)
}
