import { RowFacts } from '@/components/shared/data-list'
import { destinationTrouble } from '@/integrations/studio-api'
import { formatAgo } from '@/shared/format-date'
import { type DestinationLineProps, placeOf } from './lib'

/** Where it goes and how the last one went, in the words of whoever answered. */
export function DestinationLine({ destination, isOwnerShown = false }: DestinationLineProps) {
  const { organization, lastDeliveredAt } = destination
  const trouble = destinationTrouble(destination)
  return (
    <span className="text-pretty text-2xs text-muted-foreground">
      <RowFacts>
        {placeOf(destination)}
        {isOwnerShown && organization}
        {trouble ? (
          <span className="text-severity-error-ink">{trouble}</span>
        ) : lastDeliveredAt ? (
          `delivered ${formatAgo(lastDeliveredAt)}`
        ) : (
          'nothing sent yet'
        )}
      </RowFacts>
    </span>
  )
}
