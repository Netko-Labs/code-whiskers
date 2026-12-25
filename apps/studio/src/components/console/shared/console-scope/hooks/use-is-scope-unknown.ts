import { useQuery } from '@tanstack/react-query'
import { organizationsQuery, repositoriesQuery } from '@/integrations/studio-api'
import type { ConsoleScope } from '../types'
import { isUnknownScope } from '../utils'
import { useConsoleScope } from './use-console-scope'

/** False until both lists were read: nothing is called unknown before that. */
export function useIsScopeUnknown(followed?: ConsoleScope): boolean {
  const scope = useConsoleScope()
  const { data: repositories } = useQuery({ ...repositoriesQuery(), retry: false })
  const { data: organizations } = useQuery({ ...organizationsQuery(), retry: false })
  return isUnknownScope(followed ?? scope, { repositories, organizations })
}
