import { Button } from '@code-whiskers/ui/components/button'
import { type RetryButtonProps, useRetryState } from './lib'

export function RetryButton({ onRetry, className }: RetryButtonProps) {
  const { isRetrying, label } = useRetryState()

  return (
    <Button
      size="sm"
      variant="outline"
      className={className}
      disabled={isRetrying}
      onClick={onRetry}
    >
      {label}
    </Button>
  )
}
