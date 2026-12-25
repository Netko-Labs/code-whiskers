import { useQuery } from '@tanstack/react-query'
import { alertRuleQuery } from '@/integrations/alerts-api'
import { ResponseError } from '@/integrations/observability'
import { organizationsQuery } from '@/integrations/studio-api'
import { useRetryFailed } from '../../../../shared/failed-reads'
import { useRuleNames } from '../../../shared/rule-names'
import type { RuleEditorSearch, RuleSource } from '../types'
import { draftToEdit, newRuleDraft } from '../utils'

/** Gone, someone else's, or never an id at all. */
const isMissing = (error: Error | null) =>
  error instanceof ResponseError && (error.status === 404 || error.status === 422)

/** The draft the editor starts from: the saved rule, or a new one. */
export function useRuleSource(
  ruleId: string | undefined,
  { template, project }: RuleEditorSearch,
): RuleSource {
  const rule = useQuery({ ...alertRuleQuery(ruleId ?? ''), enabled: Boolean(ruleId), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const names = useRuleNames()
  const retry = useRetryFailed()

  if (isMissing(rule.error)) return { status: 'missing' }
  // Only a first read that failed: a later one must not take the draft off the screen.
  if (ruleId && rule.isLoadingError) return { status: 'error', missing: 'The rule', retry }
  if (orgs.isLoadingError) return { status: 'error', missing: 'Your organizations', retry }
  if (!orgs.data || rule.isLoading || names.isLoading) return { status: 'loading' }
  if (rule.data) {
    const { projects } = names.namesOf(rule.data)
    return { status: 'ready', initial: draftToEdit(rule.data, projects), rule: rule.data }
  }

  // Asked for one project, the editor must not quietly open on all of them.
  if (project && !names.projects) return { status: 'error', missing: 'The project', retry }
  const wanted = project ? (names.projects?.find(({ id }) => id === project) ?? null) : undefined
  const initial = newRuleDraft(template, wanted, orgs.data)
  return initial ? { status: 'ready', initial, rule: null } : { status: 'unconnected' }
}
