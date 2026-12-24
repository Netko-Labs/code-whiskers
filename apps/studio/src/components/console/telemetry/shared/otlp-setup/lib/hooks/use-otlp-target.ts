import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useConsoleScope } from '@/components/console/shared/console-scope'
import { consoleOrigin } from '@/components/console/shared/project-setup'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import type { OtlpTarget } from '../types'
import { ingestingProject } from '../utils'

/** Where to point an exporter: this console, with a key of the project in scope. */
export function useOtlpTarget(): OtlpTarget {
  const scope = useConsoleScope()
  const { data: projects, isPending } = useQuery({ ...whiskersProjectsQuery(), retry: false })

  return useMemo(() => {
    const project = ingestingProject(projects ?? [], scope.projectIds)
    return {
      isLoading: isPending,
      project,
      key: project?.keys.find((key) => key.isEnabled) ?? null,
      origin: consoleOrigin(),
    }
  }, [projects, isPending, scope.projectIds])
}
