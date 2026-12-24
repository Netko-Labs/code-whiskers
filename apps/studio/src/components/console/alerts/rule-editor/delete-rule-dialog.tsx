import { Button } from '@code-whiskers/ui/components/button'
import { ConfirmAction } from '../../shared/confirm-dialog'
import { type DeleteRuleDialogProps, useRuleDelete } from './lib'

export function DeleteRuleDialog({ rule }: DeleteRuleDialogProps) {
  const remove = useRuleDelete(rule)

  return (
    <ConfirmAction
      trigger={
        <Button size="sm" variant="ghost" className="text-muted-foreground">
          Delete
        </Button>
      }
      title={`Delete the rule ${rule.name}?`}
      confirmLabel="Delete rule"
      onConfirm={remove}
    >
      It stops watching at once, and the record of every alert it sent goes with it. This cannot be
      undone. Muting it keeps both.
    </ConfirmAction>
  )
}
