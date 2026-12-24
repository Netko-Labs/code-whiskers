import { IssueView } from './issue-view'
import type { IssueDetailProps } from './lib'

/** The issue in the pane beside a list; it starts over with each one. */
export function IssueDetail({ issueId, seed }: IssueDetailProps) {
  return <IssueView key={issueId} issueId={issueId} seed={seed} />
}
