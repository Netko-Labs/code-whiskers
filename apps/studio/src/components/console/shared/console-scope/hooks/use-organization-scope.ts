import { useSearch } from '@tanstack/react-router'
import type { ConsoleScope } from '../types'
import { useResolvedScope } from './use-resolved-scope'

export function usePickedOrganization(): string | null {
  return useSearch({ strict: false, select: (search) => search.org ?? null })
}

/** The whole organization, whatever repository the page has picked: the bell and the pickers. */
export function useOrganizationScope(): ConsoleScope {
  return useResolvedScope(null, usePickedOrganization())
}
