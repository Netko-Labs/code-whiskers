import { Button } from '@code-whiskers/ui/components/button'
import { ConfirmAction } from '../../shared/confirm-dialog'
import { APPROVE_CONSEQUENCE, type ApproveInstallationProps } from './lib'

export function ApproveInstallation({ installation, onApprove }: ApproveInstallationProps) {
  const { login } = installation
  return (
    <ConfirmAction
      trigger={
        <Button size="sm" variant="outline" aria-label={`Approve ${login}`}>
          Approve
        </Button>
      }
      title={`Approve ${login}?`}
      confirmLabel="Approve"
      isDestructive={false}
      onConfirm={() => onApprove(installation)}
    >
      {APPROVE_CONSEQUENCE}
    </ConfirmAction>
  )
}
