import { IssueView } from './issue-view'
import type { IssuePageProps } from './lib'

/** The issue on its own page; the event on screen is part of the address. */
export function IssuePage({ issueId, eventId, onEvent }: IssuePageProps) {
  return (
    <IssueView key={issueId} issueId={issueId} eventChoice={{ eventId, pick: onEvent }} isPage />
  )
}
