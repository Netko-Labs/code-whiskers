import { cn } from '@code-whiskers/ui/lib/utils'
import { IconCheck } from '@tabler/icons-react'
import { TRIGGER_COPY } from '../shared/rule-copy'
import type { TriggerOptionProps } from './lib'

/** Issue events combine like checkboxes, the rest replace like radios: the mark's shape says which. */
export function TriggerOption({
  trigger,
  isChosen,
  isCombinable,
  onToggle,
  children,
}: TriggerOptionProps) {
  const copy = TRIGGER_COPY[trigger]
  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-pressed={isChosen}
        onClick={onToggle}
        className="focus-ring -mx-2 flex items-start gap-3 rounded-md px-2 py-1.5 pointer-coarse:sm:py-2.5 text-left transition-colors duration-fast hover:bg-surface-hover"
      >
        <span
          className={cn(
            'mt-0.5 flex size-4 shrink-0 items-center justify-center border transition-colors duration-fast',
            isCombinable ? 'rounded-[4px]' : 'rounded-full',
            isChosen ? 'border-foreground bg-foreground text-background' : 'border-rule-strong',
          )}
        >
          {isChosen &&
            (isCombinable ? (
              <IconCheck className="size-3" stroke={2.5} />
            ) : (
              <span className="size-1.5 rounded-full bg-background" />
            ))}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-x-3 text-ui sm:flex-row">
          <span
            className={cn(
              'sm:w-[208px] sm:shrink-0',
              isChosen ? 'font-medium text-foreground' : 'text-body',
            )}
          >
            {copy.label}
          </span>
          <span className="text-pretty text-muted-foreground max-sm:text-2xs">
            {copy.description}
          </span>
        </span>
      </button>
      {isChosen && children}
    </div>
  )
}
