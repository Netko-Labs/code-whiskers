import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { whiskersIssueEventQuery } from '@/integrations/whiskers'
import { useRetryFailed } from '../../../shared/failed-reads'
import type { EventChoice, IssueEventState } from '../types'
import { readStatusOf } from '../utils'

const LATEST = 'latest'

/**
 * One event at a time. The newest is held by its own id once it has loaded: `latest` would turn into
 * another event under whoever is reading it, each time one arrives.
 */
export function useIssueEvent(issueId: string, choice?: EventChoice): IssueEventState {
  const queryClient = useQueryClient()
  const [picked, setPicked] = useState<string | null>(null)
  const [heldId, setHeldId] = useState<string | null>(null)
  const { eventId, pick } = choice ?? { eventId: picked, pick: setPicked }
  const askedId = eventId ?? heldId ?? LATEST
  const query = useQuery({ ...whiskersIssueEventQuery(issueId, askedId), retry: false })
  const { data: event, isFetching, isPlaceholderData } = query

  useEffect(() => {
    if (askedId !== LATEST || isFetching || isPlaceholderData || !event?.id) return
    queryClient.setQueryData(whiskersIssueEventQuery(issueId, event.id).queryKey, event)
    setHeldId(event.id)
  }, [askedId, isFetching, isPlaceholderData, event, issueId, queryClient])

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
    status: readStatusOf(query),
    isLatestAsked: askedId === LATEST,
    isStepping: isPlaceholderData,
    goOlder: step(event?.prevId),
    goNewer: step(event?.nextId),
    goTo,
    retry: useRetryFailed(),
  }
}
