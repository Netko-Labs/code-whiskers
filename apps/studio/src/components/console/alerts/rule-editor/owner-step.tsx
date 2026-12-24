import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { FormField } from '../shared/form-field'
import { EditorStep } from './editor-step'
import type { StepProps } from './lib'

/** Decides which projects and destinations the rest of the rule can choose from. */
export function OwnerStep({ model }: StepProps) {
  const { draft, dispatch, installations } = model
  return (
    <EditorStep label="For">
      <FormField id="rule-organization" label="Organization" isLabelHidden>
        <NativeSelect
          className="w-full max-w-64"
          value={String(draft.installationId ?? '')}
          onChange={(event) =>
            dispatch({ kind: 'move-to', installationId: Number(event.target.value) })
          }
        >
          {installations.map((org) => (
            <NativeSelectOption key={org.installationId} value={String(org.installationId)}>
              {org.name ?? org.login}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </FormField>
    </EditorStep>
  )
}
