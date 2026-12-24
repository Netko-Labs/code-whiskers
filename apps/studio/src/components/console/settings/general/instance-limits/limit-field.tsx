import { Input } from '@code-whiskers/ui/components/input'
import { SettingField } from '../../shared/settings-ui'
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
          className="h-8 w-24 font-mono tabular-nums md:text-xs"
        />
        {spec.unit && <span className="text-muted-foreground text-ui">{spec.unit}</span>}
      </div>
    </SettingField>
  )
}
