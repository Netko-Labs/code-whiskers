import { Button } from '@code-whiskers/ui/components/button'
import { decisionHint, type FindingCardProps } from './lib'

/** Puts it away for good, or takes that back. What the code settled is not up for a decision. */
export function FindingDecision({ entry, onToggle }: Pick<FindingCardProps, 'entry' | 'onToggle'>) {
  if (entry.status !== 'open' && !entry.isDismissed) return null
  return (
    <span className="-mr-2 flex h-5 shrink-0 items-center">
      <Button
        size="xs"
        variant="ghost"
        title={decisionHint(entry)}
        onClick={() => onToggle(entry)}
        className="text-muted-foreground"
      >
        {entry.isDismissed ? 'Bring back' : 'Dismiss'}
      </Button>
    </span>
  )
}
