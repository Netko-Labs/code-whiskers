import { Button } from '@code-whiskers/ui/components/button'
import { formatTimeOfDay } from '@/shared/format-date'
import type { CheckAgainProps } from '../lib'

export function CheckAgain({ check }: CheckAgainProps) {
  const { state, isChecking, checkedAt, reason, checkAgain } = check
  const lastAnswer =
    state === 'unanswered'
      ? reason
      : checkedAt &&
        `Last checked at ${formatTimeOfDay(checkedAt)}. A change on GitHub can take a minute to show.`

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button type="button" size="sm" disabled={isChecking} onClick={checkAgain}>
        {isChecking ? 'Checking' : 'Check again'}
      </Button>
      <span role="status" className="text-2xs text-muted-foreground">
        {lastAnswer}
      </span>
    </div>
  )
}
