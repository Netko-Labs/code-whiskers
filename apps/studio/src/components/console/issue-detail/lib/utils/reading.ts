import { countOf, formatInteger } from '@/components/shared/stats'
import { ResponseError } from '@/integrations/observability'
import type { WhiskersEventDetail } from '@/integrations/whiskers'
import { searchText } from '../../../shared/console-routing'
import { LATEST_EVENT } from '../constants'
import type { AskedEvent, IssueEventSearch, ReadResult, ReadStatus } from '../types'

/** Only a 404 says a thing is gone; a worker that did not answer says nothing about it. */
export function readStatusOf({ data, error }: ReadResult): ReadStatus {
  if (data !== undefined) return 'ready'
  if (!error) return 'pending'
  return error instanceof ResponseError && error.status === 404 ? 'missing' : 'failed'
}

/**
 * The event picked, else the newest: by its own id once it has loaded, or `latest` would turn into
 * another event under whoever is reading it, each time one arrives.
 */
export function askedEventOf(eventId: string | null, heldId: string | null): AskedEvent {
  const askedId = eventId ?? heldId ?? LATEST_EVENT
  return { askedId, isLatestAsked: askedId === LATEST_EVENT }
}

/** The only one stored can be the last of many that expired, so the issue's own count decides. */
export function isOnlyEvent(event: WhiskersEventDetail | undefined, seen: number): boolean {
  return seen <= 1 && !event?.prevId && !event?.nextId
}

export function eventNameOf(event: WhiskersEventDetail | undefined, seen: number): string {
  if (!event) return 'Event'
  if (isOnlyEvent(event, seen)) return 'The only event'
  if (!event.nextId) return 'Latest event'
  return event.prevId ? 'Event' : 'Oldest event'
}

/** Events expire and the issue's own count does not go down, so the two can differ. */
export function storedNote(stored: number, seen: number): string {
  if (stored >= seen) return countOf(stored, 'event')
  return `${countOf(stored, 'event')} stored, of ${formatInteger(seen)} seen`
}

/** Names the key when there is none: the router would bring back what the address said. */
export function parseIssueEventSearch(input: Record<string, unknown>): IssueEventSearch {
  return { event: searchText(input.event) }
}
