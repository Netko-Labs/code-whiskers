import { destinationTrouble } from '@/integrations/studio-api'
import { FACT_DOT } from '@/shared/facts'
import { formatAgo } from '@/shared/format-date'
import { type DestinationLineProps, placeOf } from './lib'

/** Where it goes and how the last one went, in the words of whoever answered. */
export function DestinationLine({ destination, isOwnerShown = false }: DestinationLineProps) {
  const { organization, lastDeliveredAt } = destination
  const trouble = destinationTrouble(destination)
  return (
    <span className="text-pretty text-2xs text-muted-foreground">
      {placeOf(destination)}
      {isOwnerShown && `${FACT_DOT}${organization}`}
      {FACT_DOT}
      {trouble ? (
        <span className="text-severity-error-ink">{trouble}</span>
      ) : lastDeliveredAt ? (
        `delivered ${formatAgo(lastDeliveredAt)}`
      ) : (
        'nothing sent yet'
      )}
    </span>
  )
}
