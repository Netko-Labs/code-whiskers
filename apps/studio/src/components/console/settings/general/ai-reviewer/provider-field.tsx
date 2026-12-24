import { SettingField } from '../../../shared/settings-ui'
import { FieldCaption } from './field-caption'
import { InheritSelect } from './inherit-select'
import {
  asProvider,
  inheritedOf,
  PROVIDER_LABEL,
  PROVIDER_OPTIONS,
  type ReviewerProviderFieldProps,
} from './lib'

export function ProviderField({ form, field, label, description }: ReviewerProviderFieldProps) {
  const id = `reviewer-${field}`
  const note = form.noteOf(field)
  const inherited = asProvider(inheritedOf(note))

  return (
    <SettingField
      id={id}
      label={label}
      description={description}
      caption={<FieldCaption note={note} />}
    >
      <InheritSelect
        id={id}
        value={form.draft[field]}
        inherited={inherited && PROVIDER_LABEL[inherited]}
        options={PROVIDER_OPTIONS}
        onValueChange={(value) => form.setField(field, value)}
      />
    </SettingField>
  )
}
