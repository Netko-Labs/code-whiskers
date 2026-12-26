import { useQuery } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { organizationsQuery } from '@/integrations/studio-api'
import {
  foreignOwnerIn,
  projectScopeValue,
  resolveScope,
  usePickedOrganization,
} from '../../../../shared/console-scope'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { ruleSentence } from '../../../shared/rule-copy'
import { useEnvironmentNote } from '../../../shared/rule-environment'
import { useRuleNames } from '../../../shared/rule-names'
import type { ProjectAlertsModel, WatchedProject } from '../types'
import { rulesWatching, toldBy } from '../utils'

/** What would speak up for one project today, and who would hear it. */
export function useProjectAlerts(project: WatchedProject): ProjectAlertsModel {
  const rules = useQuery({ ...alertRulesQuery(), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const names = useRuleNames()
  const environmentNote = useEnvironmentNote()
  const picked = usePickedOrganization()
  const retry = useRetryFailed()

  if (rules.isLoadingError || orgs.isLoadingError) return { status: 'failed', retry }
  if (!rules.data || !orgs.data || names.isLoading) return { status: 'loading' }
  if (orgs.data.length === 0) return { status: 'unconnected' }

  const watching = rulesWatching(project, rules.data)
  const place = resolveScope(projectScopeValue(project.id), [project], picked)
  const owner = foreignOwnerIn(place, orgs.data)
  if (owner && watching.length === 0) return { status: 'elsewhere', owner }

  const waiting = watching.filter(({ state }) => state === 'waiting')
  return {
    status: 'ready',
    rules: watching.map((rule) => ({
      rule,
      sentence: ruleSentence(rule, names.namesOf(rule)),
      environmentNote: environmentNote(rule),
    })),
    destinations: names.destinations && toldBy(watching, names.destinations),
    unheard: orgs.data.filter((org) =>
      waiting.some(({ installationId }) => installationId === org.installationId),
    ),
    isOwnerShown: new Set(watching.map(({ installationId }) => installationId)).size > 1,
    retry,
  }
}
