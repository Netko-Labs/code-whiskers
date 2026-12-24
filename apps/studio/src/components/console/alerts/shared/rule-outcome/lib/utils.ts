import { formatAge } from '@/shared/format-date'
import type { Outcome, RuleOutcomeProps } from './types'
import { OUTCOME } from './values'

/** When it last fired and whether that got through; firings are kept 90 days, the date for good. */
export function outcomeOf({ lastFiring, lastFiredAt }: RuleOutcomeProps['rule']): Outcome {
  if (lastFiring?.isSending) return { text: 'Sending now', tone: 'neutral' }
  if (lastFiring) {
    const { text, tone } = OUTCOME[lastFiring.status]
    return { text: `${text} ${formatAge(lastFiring.createdAt)} ago`, tone }
  }
  return {
    text: lastFiredAt ? `Fired ${formatAge(lastFiredAt)} ago` : 'Never fired',
    tone: 'neutral',
  }
}
