import { Button } from '@code-whiskers/ui/components/button'
import { DialogFooter } from '@code-whiskers/ui/components/dialog'
import { Field, FieldLabel } from '@code-whiskers/ui/components/field'
import { Input } from '@code-whiskers/ui/components/input'
import { Spinner } from '@code-whiskers/ui/components/spinner'
import { type FormEvent, useState } from 'react'
import { LoadNote } from '@/components/shared/empty-state'
import { useViewTeams, type ViewFormProps } from './lib'
import { ViewShareField } from './view-share-field'

export function ViewForm({
  initial,
  preferredTeam,
  submitLabel,
  onSubmit,
  onClose,
}: ViewFormProps) {
  const [draft, setDraft] = useState(initial)
  const [isSaving, setSaving] = useState(false)
  const { teams, isMissing, retry } = useViewTeams()
  const name = draft.name.trim()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name || isSaving) return
    setSaving(true)
    const isDone = await onSubmit({ ...draft, name })
    setSaving(false)
    if (isDone) onClose()
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
      <Field>
        <FieldLabel htmlFor="view-name">Name</FieldLabel>
        <Input
          id="view-name"
          value={draft.name}
          maxLength={80}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
      </Field>
      {teams.length > 0 && (
        <ViewShareField
          draft={draft}
          teams={teams}
          preferredTeam={preferredTeam}
          onChange={(patch) => setDraft({ ...draft, ...patch })}
        />
      )}
      {isMissing && (
        <LoadNote onRetry={retry}>
          Your organizations did not load, so sharing cannot be changed right now.
        </LoadNote>
      )}
      <DialogFooter>
        <Button type="submit" size="sm" disabled={!name || isSaving}>
          {isSaving && <Spinner className="size-3.5" />}
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}
