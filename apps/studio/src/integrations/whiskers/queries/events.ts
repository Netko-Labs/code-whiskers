import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { fetchWhiskers } from '../client'
import {
  params,
  WHISKERS_QUERY_KEY,
  whiskersEventDetailSchema,
  whiskersIssueEventListSchema,
} from '../lib'

/** Newest first, a cursor page at a time. */
export const whiskersIssueEventsQuery = (issueId: string) =>
  infiniteQueryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'issue-events', issueId],
    queryFn: ({ pageParam }) =>
      fetchWhiskers(
        `/issues/${encodeURIComponent(issueId)}/events${params({ cursor: pageParam ?? undefined })}`,
        whiskersIssueEventListSchema,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  })

/**
 * `eventId` is a row id, or `latest` / `oldest`. Stepping keeps the event on screen until the next
 * one lands; another issue starts empty.
 */
export const whiskersIssueEventQuery = (issueId: string, eventId: string) =>
  queryOptions({
    queryKey: [WHISKERS_QUERY_KEY, 'issue-event', issueId, eventId],
    queryFn: () =>
      fetchWhiskers(
        `/issues/${encodeURIComponent(issueId)}/events/${encodeURIComponent(eventId)}`,
        whiskersEventDetailSchema,
      ),
    placeholderData: (previous, query) => (query?.queryKey[2] === issueId ? previous : undefined),
  })
