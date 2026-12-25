import { ConfirmDialog } from '../../shared/confirm-dialog'
import { clip } from '../../shared/issue-lifecycle'
import { type IssueDeleteDialogProps, issueDeletionWords } from '../lib'

export function IssueDeleteDialog({ issue, deletion }: IssueDeleteDialogProps) {
  return (
    <ConfirmDialog
      isOpen={deletion.isAsking}
      onOpenChange={deletion.setAsking}
      title={`Delete the issue ${clip(issue.title)}?`}
      confirmLabel="Delete issue"
      isPending={deletion.isPending}
      onConfirm={deletion.remove}
    >
      {issueDeletionWords(issue)} This cannot be undone.
    </ConfirmDialog>
  )
}
