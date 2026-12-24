import { Fold, SettingField } from '../../../shared/settings-ui'
import { FieldCaption } from './field-caption'
import { InheritSelect } from './inherit-select'
import {
  agentLimitsText,
  EFFORT_OPTIONS,
  inheritedOf,
  NUMBER_FIELDS,
  type ReviewerFormProps,
} from './lib'
import { NumberField } from './number-field'

/** Only an agent thinks, takes turns and spends as it goes, so these show for Claude alone. */
export function AgentLimits({ form }: ReviewerFormProps) {
  const note = form.noteOf('effort')

  return (
    <Fold label="Effort, turns and budget" summary={agentLimitsText(form.draft, form.reviewer)}>
      <SettingField
        id="reviewer-effort"
        label="Effort"
        description="How long it thinks before it answers"
        caption={<FieldCaption note={note} />}
      >
        <InheritSelect
          id="reviewer-effort"
          value={form.draft.effort}
          inherited={inheritedOf(note)}
          options={EFFORT_OPTIONS}
          onValueChange={(value) => form.setField('effort', value)}
        />
      </SettingField>
      {NUMBER_FIELDS.map((spec) => (
        <NumberField key={spec.field} form={form} spec={spec} />
      ))}
    </Fold>
  )
}
