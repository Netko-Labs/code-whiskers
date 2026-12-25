import { Button } from '@code-whiskers/ui/components/button'
import { destinationRing } from '../../../shared/ring-state'
import { SettingsRowRing } from '../../../shared/settings-ui'
import { DestinationLine } from '../destination-line'
import type { DestinationEntryProps } from './types'

/** A place an alert goes, whether it works, and a message to find out. */
export function DestinationEntry({
  destination,
  isTesting,
  onTest,
  isOwnerShown,
  htmlFor,
}: DestinationEntryProps) {
  const Name = htmlFor ? 'label' : 'span'
  return (
    <>
      <SettingsRowRing ring={destinationRing(destination)} />
      <Name htmlFor={htmlFor} className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-foreground text-ui">{destination.name}</span>
        <DestinationLine destination={destination} isOwnerShown={isOwnerShown} />
      </Name>
      <Button
        size="xs"
        variant="outline"
        onClick={onTest}
        disabled={isTesting}
        aria-label={`Send test to ${destination.name}`}
      >
        {isTesting ? 'Sending…' : 'Send test'}
      </Button>
    </>
  )
}
