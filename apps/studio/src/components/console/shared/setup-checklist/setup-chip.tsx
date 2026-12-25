import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@code-whiskers/ui/components/popover'
import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { StateRing } from '@/components/shared/status'
import { TOOLBAR_BUTTON } from '@/components/shared/toolbar'
import { type SetupChipProps, setupProgressOf, useSetupDismissal, useSetupSteps } from './lib'
import { SetupStepLink } from './setup-step-link'

const QUIET = 'focus-ring rounded-sm px-2 text-2xs text-muted-foreground hover:text-foreground'

/** What the instance still needs, in one button; gone once nothing is left or someone hides it. */
export function SetupChip({ className }: SetupChipProps) {
  const progress = setupProgressOf(useSetupSteps())
  const { isDismissed, dismiss } = useSetupDismissal()
  if (isDismissed || !progress.isKnown || progress.next.length === 0) return null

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
          <button type="button" onClick={dismiss} className={QUIET}>
            Hide
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
