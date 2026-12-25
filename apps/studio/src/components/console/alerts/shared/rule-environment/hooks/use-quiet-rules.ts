import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { type WhiskersProject, whiskersProjectEnvironmentsQuery } from '@/integrations/whiskers'
import type { QuietRules } from '../types'
import { ownRules, quietRules, quietSentence } from '../utils'
import { useWatchAny } from './use-watch-any'

/**
 * What a project's rules make of an error that landed, by where it came from: null while one of them
 * looks there, and until that is known. `environment` is null when the error names none.
 */
export function useQuietRules(
  project: Pick<WhiskersProject, 'id' | 'name' | 'repository'>,
  environment: string | null | undefined,
): QuietRules | null {
  const isLanded = environment !== undefined
  const rules = useQuery({ ...alertRulesQuery(), retry: false, enabled: isLanded })
  const reports = useQuery({
    ...whiskersProjectEnvironmentsQuery(),
    retry: false,
    enabled: isLanded,
  })
  const watchAny = useWatchAny()

  const report =
    reports.isSuccess && reports.data?.find(({ projectId }) => projectId === project.id)
  if (!isLanded || !rules.data || !report) return null
  const quiet = quietRules(project, environment, rules.data, report.appEnvironments)
  if (quiet.length === 0) return null
  const own = ownRules(quiet)
  return {
    sentence: quietSentence(quiet),
    ...(own.length > 0 && { watchAny: () => watchAny(project.name, own) }),
  }
}
