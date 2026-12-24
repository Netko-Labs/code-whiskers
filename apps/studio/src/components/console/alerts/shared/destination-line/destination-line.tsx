import { formatAge } from '@/shared/format-date'
import { type DestinationLineProps, placeOf } from './lib'

/** Where it goes and how the last one went, in the words of whoever answered. */
export function DestinationLine({ destination, isOwnerShown = false }: DestinationLineProps) {
  const { organization, lastError, lastDeliveredAt } = destination
  return (
    <span className="text-pretty text-2xs text-muted-foreground">
      {placeOf(destination)}
      {isOwnerShown && ` · ${organization}`} ·{' '}
      {lastError ? (
        <span className="text-severity-error-ink">{lastError}</span>
      ) : lastDeliveredAt ? (
        `delivered ${formatAge(lastDeliveredAt)} ago`
      ) : (
        'nothing sent yet'
      )}
    </span>
  )
}
