import { AlertDialogCancel, AlertDialogFooter } from '@code-whiskers/ui/components/alert-dialog'
import { Button } from '@code-whiskers/ui/components/button'
import { Input } from '@code-whiskers/ui/components/input'
import { Spinner } from '@code-whiskers/ui/components/spinner'
import { useId, useState } from 'react'
import type { ConfirmAnswerProps } from './lib'

/** Mounted with the dialog, so what was typed for one question never answers the next. */
export function ConfirmAnswer({
  confirmLabel,
  typed,
  isDestructive,
  cancelLabel = isDestructive ? 'Keep it' : 'Cancel',
  isPending,
  onConfirm,
}: ConfirmAnswerProps) {
  const [answer, setAnswer] = useState('')
  const id = useId()
  const isAnswered = typed === undefined || answer.trim() === typed

  return (
    <form
      className="contents"
      onSubmit={(event) => {
        event.preventDefault()
        if (isAnswered && !isPending) onConfirm()
      }}
    >
      {typed !== undefined && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-muted-foreground text-ui">
            Type <span className="font-medium text-foreground">{typed}</span> to confirm
          </label>
          <Input
            id={id}
            autoComplete="off"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
          />
        </div>
      )}
      <AlertDialogFooter>
        <AlertDialogCancel size="sm" disabled={isPending}>
          {cancelLabel}
        </AlertDialogCancel>
        <Button
          type="submit"
          size="sm"
          variant={isDestructive ? 'destructive' : 'default'}
          disabled={!isAnswered || isPending}
        >
          {isPending && <Spinner className="size-3.5" />}
          {confirmLabel}
        </Button>
      </AlertDialogFooter>
    </form>
  )
}
