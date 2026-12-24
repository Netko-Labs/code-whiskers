import { FieldsSkeleton, SaveBar, SettingsSection, Unanswered } from '../../../shared/settings-ui'
import { LIMIT_SPECS, useLimitsForm } from './lib'
import { LimitField } from './limit-field'

export function InstanceLimits() {
  const form = useLimitsForm()
  const wrong = Object.keys(form.errors).length

  return (
    <SettingsSection
      id="limits"
      title="Limits"
      description="A grey number is the one that applies while the field is empty."
    >
      {form.isLoading ? (
        <FieldsSkeleton rows={LIMIT_SPECS.length} />
      ) : form.isError ? (
        <Unanswered
          title="The limits did not load"
          description="The server did not answer. The ones that were saved still apply."
          onRetry={form.retry}
        />
      ) : (
        <>
          {LIMIT_SPECS.map((spec) => (
            <LimitField key={spec.name} form={form} spec={spec} />
          ))}
          {form.isDirty && (
            <SaveBar
              isPending={form.isPending}
              error={
                wrong > 0
                  ? `${wrong === 1 ? 'One number' : `${wrong} numbers`} cannot be saved`
                  : null
              }
              warning={form.loss}
              saveLabel={form.loss ? 'Save and delete' : 'Save'}
              onSave={form.save}
              onReset={form.reset}
            />
          )}
        </>
      )}
    </SettingsSection>
  )
}
