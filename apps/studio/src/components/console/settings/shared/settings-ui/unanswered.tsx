import { Button } from '@code-whiskers/ui/components/button'
import { StateRing } from '@/components/shared/status'
import type { UnansweredProps } from './lib'

/** One part of a page whose source did not answer: says which, so it never reads as empty or zero. */
export function Unanswered({ title, description, onRetry }: UnansweredProps) {
  return (
    <div
      role="alert"
      className="flex animate-enter flex-wrap items-center gap-x-6 gap-y-2.5 border-rule-soft border-b py-3 last:border-b-0"
    >
      <div className="flex min-w-0 flex-1 basis-72 gap-2.5">
        <StateRing state="broken" tone="warning" className="mt-0.5" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium text-ui">{title}</span>
          <p className="m-0 text-pretty text-muted-foreground text-ui">{description}</p>
        </div>
      </div>
      <Button size="sm" variant="outline" className="max-sm:ml-6.5" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}
