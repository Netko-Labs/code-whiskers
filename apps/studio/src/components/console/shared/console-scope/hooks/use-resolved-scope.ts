import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import type { ConsoleScope } from '../types'
import { resolveScope } from '../utils'

export function useResolvedScope(value: string | null, organization: string | null): ConsoleScope {
  const { data: projects } = useQuery({ ...whiskersProjectsQuery(), retry: false })
  return useMemo(() => resolveScope(value, projects, organization), [value, projects, organization])
}
