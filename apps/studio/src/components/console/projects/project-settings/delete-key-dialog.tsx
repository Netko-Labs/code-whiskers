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
import { formatAge } from '@/shared/format-date'
import type { DeleteKeyDialogProps } from './lib'

/** Whatever ships this DSN goes quiet for good, so when it last sent something is said first. */
export function DeleteKeyDialog({ projectKey, isLastEnabled, actions }: DeleteKeyDialogProps) {
  const { label, lastUsedAt } = projectKey
  return (
    <AlertDialog>
      <AlertDialogTrigger
        disabled={actions.isPending || isLastEnabled}
        title={isLastEnabled ? 'The last enabled key cannot be deleted' : undefined}
        render={<Button size="xs" variant="destructive" />}
      >
        Delete
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete the key {label}?</AlertDialogTitle>
          <AlertDialogDescription>
            {lastUsedAt
              ? `It last sent something ${formatAge(lastUsedAt)} ago. `
              : 'It has not sent anything yet. '}
            Every app that ships this DSN loses its errors from the next one on, and the same key
            cannot be made again. Disabling it does the same and can be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">Keep it</AlertDialogCancel>
          <AlertDialogCancel
            size="sm"
            variant="destructive"
            onClick={() => actions.remove(projectKey)}
          >
            Delete key
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
