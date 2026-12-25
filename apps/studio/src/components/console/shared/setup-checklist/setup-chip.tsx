import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@code-whiskers/ui/components/popover'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { StateRing } from '@/components/shared/status'
import { TOOLBAR_BUTTON } from '@/components/shared/toolbar'
import { focusPage } from '../page-focus'
import {
  type SetupChipProps,
  type SetupProgressProps,
  setupProgressOf,
  useSetupDismissal,
  useSetupSteps,
} from './lib'
import { SetupStepLink } from './setup-step-link'

const QUIET =
  'focus-ring tap-area rounded-sm px-2 text-2xs text-muted-foreground hover:text-foreground'

function SetupProgressChip({ className, dismiss }: SetupProgressProps) {
  const progress = setupProgressOf(useSetupSteps())
  const isComplete = progress.isKnown && progress.done === progress.total
  useEffect(() => {
    if (isComplete) dismiss()
  }, [isComplete, dismiss])
  if (!progress.isKnown || progress.next.length === 0) return null

  const hide = () => {
    focusPage()
    dismiss()
  }

  return (
    <Popover>
      <PopoverTrigger className={cn(TOOLBAR_BUTTON, 'animate-enter', className)}>
        <StateRing state="progress" value={progress.done / progress.total} size="sm" />
        Setup
        <span className="font-mono tabular-nums">
          {progress.done}/{progress.total}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="gap-1.5 p-1.5">
        <PopoverTitle className="px-2 pt-1.5 text-ui">Finish setting up</PopoverTitle>
        <div className="flex flex-col">
          {progress.next.map((step) => (
            <SetupStepLink key={step.step} step={step} hasDetail />
          ))}
        </div>
        <div className="flex items-center justify-between border-rule-soft border-t pt-2 pb-1">
          <Link to="/console/settings/general" hash="setup" className={QUIET}>
            All steps
          </Link>
          <button type="button" onClick={hide} className={QUIET}>
            Hide
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/**
 * What the instance still needs, in one button. Gone for good once all of it is done or someone
 * hides it: nothing is read for it from then on.
 */
export function SetupChip({ className }: SetupChipProps) {
  const { isDismissed, dismiss } = useSetupDismissal()
  return isDismissed ? null : <SetupProgressChip className={className} dismiss={dismiss} />
}
