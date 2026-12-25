import { Checkbox } from '@code-whiskers/ui/components/checkbox'
import { DestinationEntry } from '../shared/destination-entry'
import type { DestinationPickProps } from './lib'

export function DestinationPick({
  destination,
  isChosen,
  isTesting,
  isPickable,
  hasProblem,
  onToggle,
  onTest,
}: DestinationPickProps) {
  const id = `rule-destination-${destination.id}`
  return (
    <li className="flex items-center gap-3 py-2">
      {isPickable && (
        <Checkbox
          id={id}
          checked={isChosen}
          onCheckedChange={onToggle}
          aria-invalid={hasProblem ? true : undefined}
          className="mt-0.5 self-start aria-invalid:not-focus-visible:ring-0"
        />
      )}
      <DestinationEntry
        destination={destination}
        isTesting={isTesting}
        onTest={onTest}
        htmlFor={isPickable ? id : undefined}
      />
    </li>
  )
}
