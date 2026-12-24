import { Input } from '@code-whiskers/ui/components/input'
import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { EVIDENCE_FIELD, FormField } from '../../shared/form-field'
import {
  EXAMPLE_NOTE,
  type NoteScopeFieldsProps,
  repositoryChoicesOf,
  WHOLE_INSTALLATION,
} from './lib'

/** Where a note is read. Its organization is fixed once it exists. */
export function NoteScopeFields({ draft, state, problems, onChange }: NoteScopeFieldsProps) {
  const { organizations } = state
  const organization = organizations.find(
    ({ installationId }) => String(installationId) === draft.installationId,
  )

  return (
    <>
      {!draft.id && organizations.length > 1 && (
        <FormField id="note-installation" label="Organization" problem={problems.installationId}>
          <NativeSelect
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
        </FormField>
      )}
      <FormField id="note-repository" label="Applies to">
        <NativeSelect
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
      </FormField>
      <FormField
        id="note-paths"
        label="Only in these folders"
        problem={problems.paths}
        hint={
          <>
            Empty means every file. Commas separate several; <code className="font-mono">**</code>{' '}
            matches any depth.
          </>
        }
      >
        <Input
          value={draft.paths}
          className={EVIDENCE_FIELD}
          autoComplete="off"
          spellCheck={false}
          placeholder={EXAMPLE_NOTE.paths}
          onChange={(event) => onChange({ paths: event.target.value })}
        />
      </FormField>
    </>
  )
}
