import { Button } from '@code-whiskers/ui/components/button'
import { DialogFooter } from '@code-whiskers/ui/components/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@code-whiskers/ui/components/field'
import { Textarea } from '@code-whiskers/ui/components/textarea'
import { KindPicker } from './kind-picker'
import { BODY_MAX, BODY_NEARLY_FULL, EXAMPLE_NOTE, type NoteFormProps, useNoteForm } from './lib'
import { NoteScopeFields } from './note-scope-fields'

export function NoteForm({ initial, state, onDone }: NoteFormProps) {
  const { draft, error, isSaving, update, submit } = useNoteForm(initial)
  const length = draft.body.trim().length

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit().then((isSaved) => isSaved && onDone())
      }}
      className="flex flex-col gap-5"
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="note-body">Note</FieldLabel>
          <Textarea
            id="note-body"
            rows={3}
            value={draft.body}
            placeholder={EXAMPLE_NOTE.body}
            onChange={(event) => update({ body: event.target.value })}
          />
          <FieldDescription className="text-2xs">
            {length > BODY_NEARLY_FULL
              ? `${length} of ${BODY_MAX} characters`
              : 'A sentence or two, the way you would tell a new teammate.'}
          </FieldDescription>
        </Field>
        <KindPicker value={draft.kind} onChange={(kind) => update({ kind })} />
        <NoteScopeFields draft={draft} state={state} onChange={update} />
      </FieldGroup>
      <DialogFooter className="sticky bottom-0 mb-0 flex-row flex-wrap items-center justify-end bg-popover">
        {error && (
          <p
            role="alert"
            className="m-0 min-w-0 flex-1 animate-enter text-severity-error-ink text-ui max-sm:basis-full"
          >
            {error}
          </p>
        )}
        <Button type="button" size="sm" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={isSaving}>
          {isSaving ? 'Saving…' : draft.id ? 'Save note' : 'Add note'}
        </Button>
      </DialogFooter>
    </form>
  )
}
