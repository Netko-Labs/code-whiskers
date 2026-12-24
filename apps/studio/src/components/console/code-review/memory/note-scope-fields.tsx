import { Field, FieldDescription, FieldLabel } from '@code-whiskers/ui/components/field'
import { Input } from '@code-whiskers/ui/components/input'
import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import {
  EXAMPLE_NOTE,
  type NoteScopeFieldsProps,
  repositoryChoicesOf,
  WHOLE_INSTALLATION,
} from './lib'

/** Where a note is read. Its organization is fixed once it exists. */
export function NoteScopeFields({ draft, state, onChange }: NoteScopeFieldsProps) {
  const { organizations } = state
  const organization = organizations.find(
    ({ installationId }) => String(installationId) === draft.installationId,
  )

  return (
    <>
      {!draft.id && organizations.length > 1 && (
        <Field>
          <FieldLabel htmlFor="note-installation">Organization</FieldLabel>
          <NativeSelect
            id="note-installation"
            className="w-full"
            value={draft.installationId}
            onChange={(event) =>
              onChange({ installationId: event.target.value, repositoryId: WHOLE_INSTALLATION })
            }
          >
            {organizations.map(({ installationId, name, login }) => (
              <NativeSelectOption key={installationId} value={String(installationId)}>
                {name ?? login}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="note-repository">Applies to</FieldLabel>
        <NativeSelect
          id="note-repository"
          className="w-full"
          value={draft.repositoryId}
          onChange={(event) => onChange({ repositoryId: event.target.value })}
        >
          <NativeSelectOption value={WHOLE_INSTALLATION}>
            Every repository in {organization?.login ?? 'the organization'}
          </NativeSelectOption>
          {repositoryChoicesOf(draft, state).map(({ value, label }) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor="note-paths">Only in these folders</FieldLabel>
        <Input
          id="note-paths"
          value={draft.paths}
          className="font-mono"
          autoComplete="off"
          spellCheck={false}
          placeholder={EXAMPLE_NOTE.paths}
          onChange={(event) => onChange({ paths: event.target.value })}
        />
        <FieldDescription className="text-2xs">
          Empty means every file. Commas separate several; <code className="font-mono">**</code>{' '}
          matches any depth.
        </FieldDescription>
      </Field>
    </>
  )
}
