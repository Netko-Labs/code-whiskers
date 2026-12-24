import { Input } from '@code-whiskers/ui/components/input'
import { SettingField } from '../../shared/settings-ui'
import { FieldCaption } from './field-caption'
import type { ReviewerNumberFieldProps } from './lib'

export function NumberField({ form, spec }: ReviewerNumberFieldProps) {
  const id = `reviewer-${spec.field}`
  const note = form.noteOf(spec.field)
  const inherited =
    note.isEdited || !note.origin ? 'Inherit' : (note.origin.value?.toString() ?? 'No limit')

  return (
    <SettingField
      id={id}
      label={spec.label}
      description={spec.description}
      caption={<FieldCaption note={note} />}
    >
      <Input
        id={id}
        value={form.draft[spec.field]}
        inputMode={spec.inputMode}
        placeholder={inherited}
        autoComplete="off"
        onChange={(event) => form.setField(spec.field, event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') form.save()
          if (event.key === 'Escape') form.resetField(spec.field)
        }}
        className="h-8 font-mono md:text-xs"
      />
    </SettingField>
  )
}
