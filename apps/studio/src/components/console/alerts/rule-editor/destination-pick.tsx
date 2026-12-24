import { Button } from '@code-whiskers/ui/components/button'
import { Checkbox } from '@code-whiskers/ui/components/checkbox'
import { StateRing } from '@/components/shared/status'
import { destinationRing } from '../../shared/ring-state'
import { DestinationLine } from '../shared/destination-line'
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
          className="aria-invalid:not-focus-visible:ring-0"
        />
      )}
      <StateRing {...destinationRing(destination)} />
      <label htmlFor={isPickable ? id : undefined} className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-foreground text-ui">{destination.name}</span>
        <DestinationLine destination={destination} />
      </label>
      <Button
        size="xs"
        variant="outline"
        onClick={onTest}
        disabled={isTesting}
        aria-label={`Send test to ${destination.name}`}
      >
        {isTesting ? 'Sending…' : 'Send test'}
      </Button>
    </li>
  )
}
