import { Button } from '@code-whiskers/ui/components/button'
import { Input } from '@code-whiskers/ui/components/input'
import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { LoadNote } from '@/components/shared/empty-state'
import { Panel, Section, SettingRow } from '@/components/shared/page'
import { PROJECT_NAME_MAX } from '@/integrations/whiskers'
import { type ProjectSectionProps, useProjectGeneral } from './lib'

export function ProjectGeneral({ project }: ProjectSectionProps) {
  const form = useProjectGeneral(project)
  const { options, state, retry } = form.repositories
  const isListMissing = state === 'failed'

  return (
    <Section title="Name and repository">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          form.save()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') form.reset()
        }}
      >
        <Panel isFlush>
          <SettingRow label="Name" htmlFor="settings-name">
            <div className="flex w-full flex-col gap-1 sm:w-64">
              <Input
                id="settings-name"
                autoComplete="off"
                maxLength={PROJECT_NAME_MAX}
                value={form.name}
                aria-invalid={form.nameError ? true : undefined}
                aria-describedby={form.nameError ? 'settings-name-error' : undefined}
                onChange={(event) => form.change({ name: event.target.value })}
              />
              {form.nameError && (
                <p
                  id="settings-name-error"
                  role="alert"
                  className="m-0 animate-enter text-2xs text-severity-error-ink"
                >
                  {form.nameError}
                </p>
              )}
            </div>
          </SettingRow>
          <SettingRow
            label="Repository"
            htmlFor="settings-repository"
            description="Its errors show beside its reviews, and releases read their commits from it."
          >
            <div className="flex w-full flex-col gap-1.5 sm:w-64">
              <NativeSelect
                id="settings-repository"
                className="w-full"
                value={form.repository}
                disabled={isListMissing}
                aria-describedby={isListMissing ? 'settings-repository-note' : undefined}
                onChange={(event) => form.change({ repository: event.target.value })}
              >
                {options.map((option) => (
                  <NativeSelectOption key={option.value} value={option.value}>
                    {option.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {isListMissing && (
                <div id="settings-repository-note">
                  <LoadNote onRetry={retry}>The other repositories did not load.</LoadNote>
                </div>
              )}
            </div>
          </SettingRow>
          {form.isDirty && (
            <div className="flex animate-enter justify-end gap-2 border-rule-soft border-t px-4 py-3">
              <Button type="button" size="sm" variant="ghost" onClick={form.reset}>
                Discard
              </Button>
              <Button type="submit" size="sm" disabled={!!form.nameError || form.isPending}>
                {form.isPending ? 'Saving…' : 'Save'}
              </Button>
            </div>
          )}
        </Panel>
      </form>
    </Section>
  )
}
