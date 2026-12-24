import { useQuery } from '@tanstack/react-query'
import { whiskersEnvironmentsQuery, whiskersReleasesQuery } from '@/integrations/whiskers'
import type { FilterSuggestions, RuleDraft } from '../types'
import { suggestionsOf } from '../utils'

/** Environments and releases to pick from; typing any other stays possible. */
export function useFilterSuggestions(draft: RuleDraft): FilterSuggestions {
  const watched = draft.isAnyProject ? undefined : draft.projectIds
  const { data: reported = [] } = useQuery({ ...whiskersEnvironmentsQuery(watched), retry: false })
  const { data: releases = [] } = useQuery({ ...whiskersReleasesQuery(), retry: false })
  return suggestionsOf(releases, reported, draft)
}
