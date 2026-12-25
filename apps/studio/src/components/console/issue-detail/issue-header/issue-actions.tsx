import { type IssueActionsProps, useIssueActions } from '../lib'
import { IssueAssign } from './issue-assign'
import { IssuePutAway } from './issue-put-away'
import { IssueReopen } from './issue-reopen'

/** What can still be done to it: an issue that was put away offers the way back instead. */
export function IssueActions({ issue }: IssueActionsProps) {
  const actions = useIssueActions(issue)

  return (
    <div
      role="group"
      aria-label="Actions"
      tabIndex={-1}
      className="focus-ring flex max-w-full flex-wrap items-center gap-2 rounded-lg"
    >
      <IssueAssign actions={actions} />
      {issue.status === 'unresolved' ? (
        <IssuePutAway actions={actions} />
      ) : (
        <IssueReopen actions={actions} />
      )}
    </div>
  )
}
