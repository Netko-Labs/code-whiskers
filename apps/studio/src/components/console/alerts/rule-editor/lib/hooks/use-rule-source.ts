import { useQuery } from '@tanstack/react-query'
import { alertRuleQuery } from '@/integrations/alerts-api'
import { ResponseError } from '@/integrations/observability'
import { organizationsQuery } from '@/integrations/studio-api'
import type { RuleTemplateKey } from '../../../shared/rule-copy'
import { useRuleNames } from '../../../shared/rule-names'
import type { RuleSource } from '../types'
import { draftFromTemplate, draftToEdit } from '../utils'

/** Gone, someone else's, or never an id at all. */
const isMissing = (error: Error | null) =>
  error instanceof ResponseError && (error.status === 404 || error.status === 422)

/** The draft the editor starts from: the saved rule, or a template on the first organization. */
export function useRuleSource(
  ruleId: string | undefined,
  template: RuleTemplateKey | undefined,
): RuleSource {
  const rule = useQuery({ ...alertRuleQuery(ruleId ?? ''), enabled: Boolean(ruleId), retry: false })
  const orgs = useQuery({ ...organizationsQuery(), retry: false })
  const names = useRuleNames()

  if (isMissing(rule.error)) return { status: 'missing' }
  // Only a first read that failed: a later one must not take the draft off the screen.
  if (rule.isLoadingError || orgs.isLoadingError) {
    return {
      status: 'error',
      retry: () => {
        if (ruleId) void rule.refetch()
        void orgs.refetch()
      },
    }
  }
  if (!orgs.data || rule.isLoading || names.isLoading) return { status: 'loading' }
  if (rule.data) {
    const { projects } = names.namesOf(rule.data)
    return { status: 'ready', initial: draftToEdit(rule.data, projects), rule: rule.data }
  }

  const [first] = orgs.data
  if (!first) return { status: 'unconnected' }
  return {
    status: 'ready',
    initial: { ...draftFromTemplate(template), installationId: first.installationId },
    rule: null,
  }
}
