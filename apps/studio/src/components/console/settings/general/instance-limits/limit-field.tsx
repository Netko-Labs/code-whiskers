import { Input } from '@code-whiskers/ui/components/input'
import { cn } from '@code-whiskers/ui/lib/utils'
import { EVIDENCE_FIELD } from '../../../shared/form-field'
import { SettingField } from '../../../shared/settings-ui'
import type { LimitFieldProps } from './lib'
import { LimitCaption } from './limit-caption'

export function LimitField({ form, spec }: LimitFieldProps) {
  const id = `limit-${spec.name}`
  const origin = form.origins[spec.name]
  const error = form.errors[spec.name]

  return (
    <SettingField
      id={id}
      label={spec.label}
      description={spec.description}
      caption={<LimitCaption form={form} spec={spec} />}
      error={error}
    >
      <div className="flex items-center gap-2">
        <Input
          id={id}
          value={form.draft[spec.name]}
          inputMode="numeric"
          autoComplete="off"
          placeholder={origin?.fallback.toString() ?? ''}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => form.setValue(spec.name, event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !form.loss) form.save()
            if (event.key === 'Escape') form.resetField(spec.name)
          }}
          className={cn(EVIDENCE_FIELD, 'w-24 tabular-nums')}
        />
        {spec.unit && <span className="text-muted-foreground text-ui">{spec.unit}</span>}
      </div>
    </SettingField>
  )
}
