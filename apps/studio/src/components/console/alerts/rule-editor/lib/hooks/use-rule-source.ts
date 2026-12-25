import { useQuery } from '@tanstack/react-query'
import { alertRuleQuery } from '@/integrations/alerts-api'
import { organizationsQuery } from '@/integrations/studio-api'
import {
  projectScopeValue,
  resolveScope,
  useConsoleScope,
  usePickedOrganization,
} from '../../../../shared/console-scope'
import { useIsGone, useRetryFailed } from '../../../../shared/failed-reads'
import { useRuleNames } from '../../../shared/rule-names'
import type { RuleEditorSearch, RuleSource } from '../types'
import { draftToEdit, newRuleDraft } from '../utils'

/** The draft the editor starts from: the saved rule, or a new one. */
export function useRuleSource(
  ruleId: string | undefined,
  { template, project }: RuleEditorSearch,
): RuleSource {
  const rule = useQuery({ ...alertRuleQuery(ruleId ?? ''), enabled: Boolean(ruleId) })
  const isGone = useIsGone(rule)
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const names = useRuleNames()
  const scope = useConsoleScope()
  const picked = usePickedOrganization()
  const retry = useRetryFailed()

  if (isGone) return { status: 'missing' }
  // Only a first read that failed: a later one must not take the draft off the screen.
  if (ruleId && rule.isLoadingError) return { status: 'error', missing: 'The rule', retry }
  if (orgs.isLoadingError) return { status: 'error', missing: 'Your organizations', retry }
  if (!orgs.data || rule.isLoading || names.isLoading) return { status: 'loading' }
  if (rule.data) {
    const { projects } = names.namesOf(rule.data)
    return { status: 'ready', initial: draftToEdit(rule.data, projects), rule: rule.data }
  }

  const place = project ? resolveScope(projectScopeValue(project), names.projects, picked) : scope
  // Asked for less than an organization, the editor must not quietly open on all of one.
  if (!names.projects && place.value && !place.organization) {
    return { status: 'error', missing: project ? 'The project' : 'Projects', retry }
  }
  const initial = newRuleDraft(template, place, names.projects ?? [], orgs.data)
  return initial ? { status: 'ready', initial, rule: null } : { status: 'unconnected' }
}
