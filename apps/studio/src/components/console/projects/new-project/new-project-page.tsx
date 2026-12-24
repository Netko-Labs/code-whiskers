import { Button } from '@code-whiskers/ui/components/button'
import { Field, FieldDescription, FieldLabel } from '@code-whiskers/ui/components/field'
import { Input } from '@code-whiskers/ui/components/input'
import { NativeSelect, NativeSelectOption } from '@code-whiskers/ui/components/native-select'
import { LoadNote } from '@/components/shared/empty-state'
import { PageBody, PageHeader } from '@/components/shared/page'
import { PROJECT_NAME_MAX } from '@/integrations/whiskers'
import { ProjectColumn } from '../shared/project-column'
import { REPOSITORY_HINT, useProjectDraft } from './lib'

const PROBLEM = 'm-0 animate-enter text-2xs text-severity-error-ink'

export function NewProjectPage() {
  const draft = useProjectDraft()
  const { options, state, retry } = draft.repositories

  return (
    <ProjectColumn>
      <PageHeader
        title="New project"
        description="One app, one project: its errors, logs and traces land there. Next you pick what it runs on and copy the steps."
      />
      <PageBody className="pt-2">
        <form
          className="flex max-w-[440px] animate-enter-up flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            draft.create()
          }}
        >
          <Field>
            <FieldLabel htmlFor="project-repository">Repository</FieldLabel>
            <NativeSelect
              id="project-repository"
              className="w-full"
              value={draft.repository}
              disabled={state !== 'ready'}
              aria-describedby="project-repository-hint"
              onChange={(event) => draft.setRepository(event.target.value)}
            >
              {options.map((option) => (
                <NativeSelectOption key={option.value} value={option.value}>
                  {option.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <div id="project-repository-hint">
              {state === 'failed' ? (
                <LoadNote onRetry={retry}>{REPOSITORY_HINT[state]}</LoadNote>
              ) : (
                <FieldDescription className="text-2xs">{REPOSITORY_HINT[state]}</FieldDescription>
              )}
            </div>
          </Field>
          <Field>
            <FieldLabel htmlFor="project-name">Name</FieldLabel>
            <Input
              id="project-name"
              autoComplete="off"
              maxLength={PROJECT_NAME_MAX}
              value={draft.name}
              aria-invalid={draft.nameError ? true : undefined}
              aria-describedby={draft.nameError ? 'project-name-error' : undefined}
              onChange={(event) => draft.setName(event.target.value)}
            />
            {draft.nameError && (
              <p id="project-name-error" role="alert" className={PROBLEM}>
                {draft.nameError}
              </p>
            )}
          </Field>
          <div className="flex flex-col items-start gap-2">
            <Button type="submit" size="sm" disabled={draft.isPending}>
              {draft.isPending ? 'Creating…' : 'Create project'}
            </Button>
            {draft.failure && (
              <p role="alert" className={PROBLEM}>
                {draft.failure}
              </p>
            )}
          </div>
        </form>
      </PageBody>
    </ProjectColumn>
  )
}
