import { Button } from '@code-whiskers/ui/components/button'
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react'
import { formatInteger } from '@/components/shared/stats'
import { stepFrom, type TriageStepperProps, useOpenItem } from './lib'

/** What j and k do, for a thumb: on a phone the open item covers the list. */
export function TriageStepper({ entries, open }: TriageStepperProps) {
  const show = useOpenItem()
  const index = entries.findIndex(({ item }) => item.id === open.id)
  if (entries.length === 0) return null

  const toward = (step: number) => {
    const next = stepFrom(entries, open, step)
    return { disabled: next === open.id, onClick: () => next && show(next) }
  }
  return (
    <div className="flex items-center">
      {index !== -1 && (
        <span className="px-1 text-2xs text-muted-foreground tabular-nums">
          {formatInteger(index + 1)} of {formatInteger(entries.length)}
        </span>
      )}
      <Button variant="ghost" size="icon" aria-label="Previous item" {...toward(-1)}>
        <IconChevronUp stroke={1.75} />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Next item" {...toward(1)}>
        <IconChevronDown stroke={1.75} />
      </Button>
    </div>
  )
}
