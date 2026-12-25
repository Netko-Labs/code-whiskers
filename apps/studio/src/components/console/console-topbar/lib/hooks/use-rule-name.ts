import { useQuery } from '@tanstack/react-query'
import { alertRuleQuery } from '@/integrations/alerts-api'
import { RULE_PATH } from '../values'

/** Of the alert rule at this address, as soon as the page there has read it. */
export function useRuleName(pathname: string): string | undefined {
  const ruleId = RULE_PATH.exec(pathname)?.[1] ?? ''
  return useQuery({ ...alertRuleQuery(ruleId), enabled: false }).data?.name
}
