import { cn } from '@code-whiskers/ui/lib/utils'
import { TONE_INK } from '@/components/shared/status'
import { outcomeOf, type RuleOutcomeProps } from './lib'

/** What became of a rule's last alert; the alert itself is one hover away. */
export function RuleOutcome({ rule, className }: RuleOutcomeProps) {
  const outcome = outcomeOf(rule)
  return (
    <span
      title={rule.lastFiring?.title}
      className={cn('truncate text-2xs', TONE_INK[outcome.tone], className)}
    >
      {outcome.text}
    </span>
  )
}
