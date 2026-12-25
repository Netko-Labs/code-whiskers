import { useQuery } from '@tanstack/react-query'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { useConsoleScope } from '../../../../shared/console-scope'
import { isUnanswered } from '../../../../shared/failed-reads'
import type { AlertScope } from '../types'

export function useAlertScope(): AlertScope {
  const scope = useConsoleScope()
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  if (!scope.value || scope.organization || projects.data) return { scope, reach: 'ready' }
  return { scope, reach: isUnanswered(projects) ? 'resolving' : 'failed' }
}
