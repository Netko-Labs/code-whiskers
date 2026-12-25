import { useSearch } from '@tanstack/react-router'
import type { ConsoleScope } from '../types'
import { usePickedOrganization } from './use-organization-scope'
import { useResolvedScope } from './use-resolved-scope'

/** What the page shows: the repository or project picked in its toolbar, else the organization. */
export function useConsoleScope(): ConsoleScope {
  const value = useSearch({ strict: false, select: (search) => search.scope ?? null })
  return useResolvedScope(value, usePickedOrganization())
}
