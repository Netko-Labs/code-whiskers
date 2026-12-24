import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@code-whiskers/ui/components/alert-dialog'
import { Button } from '@code-whiskers/ui/components/button'
import { type DeleteRuleDialogProps, useRuleDelete } from './lib'

export function DeleteRuleDialog({ rule }: DeleteRuleDialogProps) {
  const remove = useRuleDelete(rule)
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={<Button size="sm" variant="ghost" className="text-muted-foreground" />}
      >
        Delete
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{rule.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            It stops watching at once, and the record of every alert it sent goes with it. This
            cannot be undone. Muting it keeps both.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">Keep it</AlertDialogCancel>
          <AlertDialogCancel size="sm" variant="destructive" onClick={remove}>
            Delete rule
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
