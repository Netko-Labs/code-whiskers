import { Button } from '@code-whiskers/ui/components/button'
import { Input } from '@code-whiskers/ui/components/input'
import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { useQuery } from '@tanstack/react-query'
import { instanceQuery } from '@/integrations/studio-api'
import { SettingField } from '../../shared/settings-ui'
import { useInstanceName } from './lib'

const FIELD_ID = 'instance-name'

export function InstanceName() {
  const { data: instance, isPending } = useQuery({ ...instanceQuery(), retry: false })
  const form = useInstanceName(instance)

  return (
    <SettingField
      id={FIELD_ID}
      label="Name"
      description="Shown to everyone who signs in"
      error={form.error}
    >
      {isPending ? (
        <Skeleton className="h-8 w-full" />
      ) : (
        <form
          className="flex w-full items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            form.save()
          }}
        >
          <Input
            id={FIELD_ID}
            value={form.name}
            autoComplete="off"
            disabled={!instance}
            aria-invalid={form.error ? true : undefined}
            aria-describedby={form.error ? `${FIELD_ID}-error` : undefined}
            onChange={(event) => form.setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') form.reset()
            }}
            className="h-8 min-w-0 flex-1 md:text-ui"
          />
          {form.isDirty && (
            <Button
              type="submit"
              size="sm"
              className="animate-enter-scale"
              disabled={!!form.error || form.isPending}
            >
              Save
            </Button>
          )}
        </form>
      )}
    </SettingField>
  )
}
