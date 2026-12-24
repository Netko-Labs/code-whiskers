import { Input } from '@code-whiskers/ui/components/input'
import { Link } from '@tanstack/react-router'
import { useRef } from 'react'
import { INLINE_LINK } from '@/components/shared/text-link'
import { FormDialogFooter } from '../../shared/form-dialog'
import { type Choice, ChoiceField, FormField, focusFirstProblem } from '../../shared/form-field'
import { type ApiKeyFormProps, type ApiKeyScope, SCOPE_LABEL, useApiKeyForm } from './lib'

const SCOPES: Choice<ApiKeyScope>[] = [
  {
    value: 'read',
    label: SCOPE_LABEL.read,
    hint: 'Sees what you see, over /v1 and MCP. For scripts, dashboards and CI.',
  },
  {
    value: 'loop',
    label: SCOPE_LABEL.loop,
    hint: (
      <>
        Also answers findings, asks for another review, adds to memory, and merges in{' '}
        <Link to="/console/repositories" className={INLINE_LINK}>
          repositories that let agents merge
        </Link>
        . For a coding agent.
      </>
    ),
  },
]

export function ApiKeyForm({ onCreated }: ApiKeyFormProps) {
  const ref = useRef<HTMLFormElement>(null)
  const form = useApiKeyForm({ onCreated })

  return (
    <form
      ref={ref}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        form.submit()
        focusFirstProblem(ref.current)
      }}
    >
      <FormField id="api-key-name" label="Name" problem={form.problem}>
        <Input
          autoComplete="off"
          value={form.draft.name}
          placeholder="release-dashboard CI"
          onChange={(event) => form.update({ name: event.target.value })}
        />
      </FormField>
      <ChoiceField
        label="What it may do"
        value={form.draft.scope}
        options={SCOPES}
        onValueChange={(scope) => form.update({ scope })}
      />
      <FormDialogFooter
        submitLabel="Create key"
        pendingLabel="Creating…"
        isPending={form.isPending}
        failure={form.failure}
      />
    </form>
  )
}
