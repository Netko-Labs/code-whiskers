import { cn } from '@code-whiskers/ui/lib/utils'
import { CodeText } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import { setupStepRing } from '../ring-state'
import type { SetupStepLinkProps } from './lib'
import { SetupLink } from './setup-link'

const ROW = 'flex items-start gap-2.5 rounded-md px-2 py-1.5 text-ui'

/** One step: done, or not checked, is words; one to do opens where it gets done. */
export function SetupStepLink({ step, hasDetail = false }: SetupStepLinkProps) {
  const isOpen = step.isKnown && !step.isDone
  const words = (
    <>
      <StateRing {...setupStepRing(step)} className="mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn('truncate', isOpen && 'text-foreground')}>{step.step}</span>
        {hasDetail && isOpen && (
          <span className="text-pretty text-2xs text-muted-foreground">
            <CodeText>{step.how}</CodeText>
          </span>
        )}
      </span>
    </>
  )
  if (!isOpen) {
    return (
      <span className={cn(ROW, 'text-muted-foreground')}>
        {words}
        {!step.isKnown && (
          <span aria-hidden="true" className="mt-px shrink-0 text-2xs">
            not checked
          </span>
        )}
      </span>
    )
  }

  return (
    <SetupLink
      link={step.link}
      className={cn(ROW, 'group focus-ring transition-colors hover:bg-surface-hover')}
      arrowClassName="mt-0.75 size-3.5 shrink-0 text-faint transition-colors group-hover:text-foreground"
    >
      {words}
    </SetupLink>
  )
}
