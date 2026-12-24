import { Button } from '@code-whiskers/ui/components/button'
import { DialogFooter } from '@code-whiskers/ui/components/dialog'
import { Input } from '@code-whiskers/ui/components/input'
import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { useRef } from 'react'
import { Segmented } from '@/components/shared/toolbar'
import { FormField, focusFirstProblem } from '../form-field'
import { DESTINATION_KINDS, type DestinationFormProps, NAME_MAX, useDestinationForm } from './lib'

export function DestinationForm(props: DestinationFormProps) {
  const { destination, installations } = props
  const ref = useRef<HTMLFormElement>(null)
  const form = useDestinationForm(props)
  const option = DESTINATION_KINDS.find(({ value }) => value === form.kind)
  const verb = destination ? 'Save' : 'Add'

  return (
    <form
      ref={ref}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        // A dialog's events bubble through React to the page that opened it, which may be a form too.
        event.stopPropagation()
        form.submit()
        focusFirstProblem(ref.current)
      }}
    >
      <FormField
        id="destination-url"
        label={destination ? 'New webhook URL' : 'Webhook URL'}
        problem={form.problems.url}
        hint={destination ? `Leave it empty to keep ${destination.urlHost}.` : option?.hint}
      >
        <Input
          type="url"
          autoComplete="off"
          spellCheck={false}
          value={form.fields.url}
          placeholder={option?.placeholder}
          className="font-mono"
          onChange={(event) => form.set({ url: event.target.value })}
        />
      </FormField>
      <FormField id="destination-name" label="Name" problem={form.problems.name}>
        <Input
          autoComplete="off"
          value={form.fields.name}
          maxLength={NAME_MAX}
          placeholder="#ops"
          onChange={(event) => form.set({ name: event.target.value })}
        />
      </FormField>
      <div className="flex flex-col items-start gap-2">
        <span className="font-medium text-ui leading-snug">Sent as</span>
        <Segmented
          label="Sent as"
          value={form.kind}
          onValueChange={(kind) => form.set({ kind })}
          options={DESTINATION_KINDS.map(({ value, label }) => ({ value, label }))}
        />
      </div>
      {!destination && installations.length > 1 && (
        <FormField
          id="destination-organization"
          label="Organization"
          hint="Only its rules can tell this destination."
        >
          <NativeSelect
            value={form.fields.installationId}
            onChange={(event) => form.set({ installationId: event.target.value })}
          >
            {installations.map((org) => (
              <NativeSelectOption key={org.installationId} value={String(org.installationId)}>
                {org.name ?? org.login}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FormField>
      )}
      {form.failure && (
        <p role="alert" className="m-0 text-2xs text-severity-error-ink">
          {form.failure}
        </p>
      )}
      <DialogFooter>
        <Button type="submit" size="sm" disabled={form.isPending}>
          {form.isPending ? 'Saving…' : form.isUnproven ? `${verb} and send a test` : verb}
        </Button>
      </DialogFooter>
    </form>
  )
}
