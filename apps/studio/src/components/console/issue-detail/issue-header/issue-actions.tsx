import { type IssueActionsProps, useIssueActions, useIssueDeletion } from '../lib'
import { IssueAssign } from './issue-assign'
import { IssueDeleteDialog } from './issue-delete-dialog'
import { IssuePutAway } from './issue-put-away'
import { IssueReopen } from './issue-reopen'

/** What can still be done to it: an issue that was put away offers the way back instead. */
export function IssueActions({ issue, isPage }: IssueActionsProps) {
  const actions = useIssueActions(issue)
  const deletion = useIssueDeletion(issue)
  const Decision = issue.status === 'unresolved' ? IssuePutAway : IssueReopen

  return (
    <div
      role="group"
      aria-label="Actions"
      tabIndex={-1}
      className="focus-ring flex max-w-full flex-wrap items-center gap-2 rounded-lg"
    >
      <IssueAssign actions={actions} />
      <Decision actions={actions} onDelete={isPage ? () => deletion.setAsking(true) : undefined} />
      <IssueDeleteDialog issue={issue} deletion={deletion} />
    </div>
  )
}
