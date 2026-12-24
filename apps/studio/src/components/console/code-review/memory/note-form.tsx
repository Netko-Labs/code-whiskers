import { Textarea } from '@code-whiskers/ui/components/textarea'
import { useRef } from 'react'
import { FormDialogFooter } from '../../shared/form-dialog'
import { ChoiceField, FormField, focusFirstProblem } from '../../shared/form-field'
import {
  BODY_MAX,
  BODY_NEARLY_FULL,
  EXAMPLE_NOTE,
  KIND_META,
  KIND_ORDER,
  type NoteFormProps,
  useNoteForm,
} from './lib'
import { NoteScopeFields } from './note-scope-fields'

export function NoteForm({ initial, state, onDone }: NoteFormProps) {
  const ref = useRef<HTMLFormElement>(null)
  const { draft, problems, failure, isSaving, update, submit } = useNoteForm({ initial, onDone })
  const length = draft.body.trim().length

  return (
    <form
      ref={ref}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit()
        focusFirstProblem(ref.current)
      }}
      className="flex flex-col gap-4"
    >
      <FormField
        id="note-body"
        label="Note"
        problem={problems.body}
        hint={
          length > BODY_NEARLY_FULL
            ? `${length} of ${BODY_MAX} characters`
            : 'A sentence or two, the way you would tell a new teammate.'
        }
      >
        <Textarea
          rows={3}
          value={draft.body}
          placeholder={EXAMPLE_NOTE.body}
          onChange={(event) => update({ body: event.target.value })}
        />
      </FormField>
      <ChoiceField
        label="What it does"
        value={draft.kind}
        options={KIND_ORDER.map((kind) => ({
          value: kind,
          label: KIND_META[kind].label,
          hint: KIND_META[kind].hint,
        }))}
        onValueChange={(kind) => update({ kind })}
      />
      <NoteScopeFields draft={draft} state={state} problems={problems} onChange={update} />
      <FormDialogFooter
        submitLabel={draft.id ? 'Save note' : 'Add note'}
        isPending={isSaving}
        failure={failure}
      />
    </form>
  )
}
