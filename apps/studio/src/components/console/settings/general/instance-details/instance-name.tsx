import { INSTANCE_NAME_MAX } from '@code-whiskers/studio-domain'
import { Input } from '@code-whiskers/ui/components/input'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { useQuery } from '@tanstack/react-query'
import { instanceQuery } from '@/integrations/studio-api'
import { SaveBar, SettingField } from '../../../shared/settings-ui'
import { useInstanceName } from './lib'

const FIELD_ID = 'instance-name'

export function InstanceName() {
  const { data: instance, isPending } = useQuery({ ...instanceQuery(), retry: false })
  const form = useInstanceName(instance)

  return (
    <form
      className="border-rule-soft border-b"
      onSubmit={(event) => {
        event.preventDefault()
        form.save()
      }}
    >
      <SettingField
        id={FIELD_ID}
        label="Name"
        description="Shown to everyone who signs in"
        error={form.error}
      >
        {isPending ? (
          <Skeleton className="h-control w-full" />
        ) : (
          <Input
            id={FIELD_ID}
            value={form.name}
            maxLength={INSTANCE_NAME_MAX}
            autoComplete="off"
            disabled={!instance}
            aria-invalid={form.error ? true : undefined}
            aria-describedby={form.error ? `${FIELD_ID}-error` : undefined}
            onChange={(event) => form.setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') form.reset()
            }}
          />
        )}
      </SettingField>
      {form.isDirty && (
        <SaveBar
          isPending={form.isPending}
          error={form.error && 'Not without a name'}
          onSave={form.save}
          onReset={form.reset}
        />
      )}
    </form>
  )
}
