import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { whiskersIssueEventQuery } from '@/integrations/whiskers'
import { useIsGone, useRetryFailed } from '../../../shared/failed-reads'
import type { EventChoice, IssueEventState } from '../types'
import { askedEventOf, readStatusOf } from '../utils'

/** One event at a time: the one picked, else the newest there was when the page opened. */
export function useIssueEvent(issueId: string, choice?: EventChoice): IssueEventState {
  const queryClient = useQueryClient()
  const [picked, setPicked] = useState<string | null>(null)
  const [heldId, setHeldId] = useState<string | null>(null)
  const { eventId, pick } = choice ?? { eventId: picked, pick: setPicked }
  const { askedId, isLatestAsked } = askedEventOf(eventId, heldId)
  const query = useQuery({ ...whiskersIssueEventQuery(issueId, askedId), retry: false })
  const { isFetching, isPlaceholderData } = query
  const isGone = useIsGone(query)
  // Asked again, one that is gone would show the event that was on screen before it.
  const event = isGone && isPlaceholderData ? undefined : query.data

  useEffect(() => {
    if (!isLatestAsked || isFetching || isPlaceholderData || !event?.id) return
    queryClient.setQueryData(whiskersIssueEventQuery(issueId, event.id).queryKey, event)
    setHeldId(event.id)
  }, [isLatestAsked, isFetching, isPlaceholderData, event, issueId, queryClient])

  const goTo = useCallback(
    (next: string | null) => {
      if (next === null) setHeldId(null)
      pick(next)
    },
    [pick],
  )
  const step = (next: string | null | undefined) => (next ? () => goTo(next) : null)

  return {
    event,
    status: readStatusOf({ data: event, error: query.error }, isGone),
    isLatestAsked,
    isStepping: isPlaceholderData,
    goOlder: step(event?.prevId),
    goNewer: step(event?.nextId),
    goTo,
    retry: useRetryFailed(),
  }
}
