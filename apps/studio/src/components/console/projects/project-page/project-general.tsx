import { Input } from '@code-whiskers/ui/components/input'
import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { LoadNote } from '@/components/shared/empty-state'
import { PROJECT_NAME_MAX } from '@/integrations/whiskers'
import { SaveBar, SettingField, SettingsSection } from '../../shared/settings-ui'
import { NAME_FIELD, type ProjectSectionProps, REPOSITORY_FIELD, useProjectGeneral } from './lib'

export function ProjectGeneral({ project }: ProjectSectionProps) {
  const form = useProjectGeneral(project)
  const { options, state, retry } = form.repositories
  const isListMissing = state === 'failed'

  return (
    <SettingsSection title="Name and repository">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          form.save()
        }}
      >
        <SettingField id={NAME_FIELD} label="Name" error={form.nameError}>
          <Input
            id={NAME_FIELD}
            autoComplete="off"
            maxLength={PROJECT_NAME_MAX}
            value={form.name}
            aria-invalid={form.nameError ? true : undefined}
            aria-describedby={form.nameError ? `${NAME_FIELD}-error` : undefined}
            onChange={(event) => form.change({ name: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Escape') form.change({ name: project.name })
            }}
          />
        </SettingField>
        <SettingField
          id={REPOSITORY_FIELD}
          label="Repository"
          description="Its errors show beside its reviews, and releases read their commits from it"
        >
          <NativeSelect
            id={REPOSITORY_FIELD}
            className="w-full"
            value={form.repository}
            disabled={isListMissing}
            aria-describedby={isListMissing ? `${REPOSITORY_FIELD}-note` : undefined}
            onChange={(event) => form.change({ repository: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Escape') form.change({ repository: project.repository ?? '' })
            }}
          >
            {options.map((option) => (
              <NativeSelectOption key={option.value} value={option.value}>
                {option.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {isListMissing && (
            <div id={`${REPOSITORY_FIELD}-note`} className="pt-1">
              <LoadNote onRetry={retry}>The other repositories did not load.</LoadNote>
            </div>
          )}
        </SettingField>
        {form.isDirty && (
          <SaveBar
            isPending={form.isPending}
            error={form.nameError && 'Not without a name'}
            onSave={form.save}
            onReset={form.reset}
          />
        )}
      </form>
    </SettingsSection>
  )
}
