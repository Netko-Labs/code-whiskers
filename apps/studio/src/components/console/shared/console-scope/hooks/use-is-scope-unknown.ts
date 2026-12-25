import { useQuery } from '@tanstack/react-query'
import { organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import { isUnknownScope } from '../utils'
import { useConsoleScope } from './use-console-scope'

/** False until both lists were read: nothing is called unknown before that. */
export function useIsScopeUnknown(): boolean {
  const scope = useConsoleScope()
  const { data: repositories } = useQuery({ ...repositoriesQuery(), retry: false })
  const { data: organizations } = useQuery({ ...organizationsQuery(), retry: false })
  return isUnknownScope(scope, { repositories, organizations })
}
