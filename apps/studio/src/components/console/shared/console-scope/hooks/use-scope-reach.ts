import { useQuery } from '@tanstack/react-query'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import type { ScopeReachState } from '../types'
import { scopeReachOf } from '../utils'
import { useConsoleScope } from './use-console-scope'

export function useScopeReach(): ScopeReachState {
  const scope = useConsoleScope()
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  return { scope, reach: scopeReachOf(scope, projects), retry: () => void projects.refetch() }
}
