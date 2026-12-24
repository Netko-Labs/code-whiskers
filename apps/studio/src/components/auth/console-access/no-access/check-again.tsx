import { Button } from '@code-whiskers/ui/components/button'
import type { CheckAgainProps } from '../lib'

export function CheckAgain({ check }: CheckAgainProps) {
  const { state, isChecking, checkedAt, reason, checkAgain } = check
  const lastAnswer =
    state === 'unanswered'
      ? reason
      : checkedAt && `Last checked at ${checkedAt.toLocaleTimeString([], { timeStyle: 'medium' })}`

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
