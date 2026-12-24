import { Input } from '@code-whiskers/ui/components/input'
import { useRef } from 'react'
import { LoadNote } from '@/components/shared/empty-state'
import { FormDialogFooter } from '../form-dialog'
import { FormField, focusFirstProblem } from '../form-field'
import { useViewForm, useViewTeams, type ViewFormProps } from './lib'
import { ViewShareField } from './view-share-field'

export function ViewForm({ preferredTeam, submitLabel, ...props }: ViewFormProps) {
  const ref = useRef<HTMLFormElement>(null)
  const { draft, problem, failure, isPending, update, submit } = useViewForm(props)
  const { teams, isMissing, retry } = useViewTeams(props.initial)

  return (
    <form
      ref={ref}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
        focusFirstProblem(ref.current)
      }}
    >
      <FormField id="view-name" label="Name" problem={problem}>
        <Input
          value={draft.name}
          maxLength={80}
          onFocus={(event) => event.target.select()}
          onChange={(event) => update({ name: event.target.value })}
        />
      </FormField>
      {teams.length > 0 && (
        <ViewShareField
          draft={draft}
          teams={teams}
          preferredTeam={preferredTeam}
          onChange={update}
        />
      )}
      {isMissing && (
        <LoadNote onRetry={retry}>
          Your organizations did not load, so sharing cannot be changed right now.
        </LoadNote>
      )}
      <FormDialogFooter submitLabel={submitLabel} isPending={isPending} failure={failure} />
    </form>
  )
}
