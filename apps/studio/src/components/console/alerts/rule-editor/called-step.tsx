import { Input } from '@code-whiskers/ui/components/input'
import { FormField } from '../../shared/form-field'
import { RULE_NAME_MAX } from '../shared/rule-copy'
import { EditorStep } from './editor-step'
import type { StepProps } from './lib'

export function CalledStep({ model }: StepProps) {
  const { draft, dispatch, suggestedName } = model
  return (
    <EditorStep label="Called">
      <FormField
        id="rule-name"
        label="Name"
        isLabelHidden
        hint="Shown in activity and in the inbox. Left empty, it is named after what it does."
      >
        <Input
          autoComplete="off"
          maxLength={RULE_NAME_MAX}
          placeholder={suggestedName}
          value={draft.name}
          onChange={(event) => dispatch({ kind: 'set', patch: { name: event.target.value } })}
        />
      </FormField>
    </EditorStep>
  )
}
