import { useQuery } from '@tanstack/react-query'
import { whiskersProjectEnvironmentsQuery, whiskersProjectsQuery } from '@/integrations/whiskers'
import type { EnvironmentWatch } from '../types'
import { environmentNote } from '../utils'

/** Compares a rule with what its projects report. While the worker is silent nothing is known of them. */
export function useEnvironmentNote(): (watch: EnvironmentWatch) => string | null {
  const projects = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const reports = useQuery({ ...whiskersProjectEnvironmentsQuery(), retry: false })
  if (!projects.isSuccess || !reports.isSuccess || !reports.data) return () => null
  const known = new Map(reports.data.map((report) => [report.projectId, report]))
  return (watch) => environmentNote(watch, projects.data, known)
}
