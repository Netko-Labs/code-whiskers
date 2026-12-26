import { LoadNote } from '@/components/shared/empty-state'
import { Segmented } from '@/components/shared/toolbar'
import { FieldProblem } from '../../../shared/form-field'
import type { StepProps } from '../lib'
import { lostReviews } from './lib'
import { ProjectChips } from './project-chips'

/** Every project is a choice of its own: emptying the list asks for one, it never means "all". */
export function ProjectPick({ model }: StepProps) {
  const { draft, dispatch, projects, problems } = model
  const known = projects ?? []
  const gone = draft.projectIds.filter((id) => !known.some((project) => project.id === id))
  const choices = [...known, ...gone.map((id) => ({ id, name: `project ${id}` }))]
  const lost = lostReviews(model)

  return (
    <div className="flex flex-col items-start gap-2 pt-0.5">
      <Segmented
        label="Projects"
        value={draft.isAnyProject ? 'any' : 'chosen'}
        onValueChange={(value) =>
          dispatch({ kind: 'set', patch: { isAnyProject: value === 'any' } })
        }
        options={[
          { value: 'any', label: 'Any project' },
          { value: 'chosen', label: 'Only some' },
        ]}
      />
      {!draft.isAnyProject && (
        <ProjectChips
          key={draft.installationId}
          choices={choices}
          chosenIds={draft.projectIds}
          isInvalid={!!problems.projects}
          onToggle={(projectId) => dispatch({ kind: 'toggle-project', projectId })}
        />
      )}
      {lost && (
        <p className="wrap-anywhere m-0 text-pretty text-2xs text-severity-warning-ink">{lost}</p>
      )}
      {!draft.isAnyProject && !projects && (
        <LoadNote onRetry={model.retry}>The projects did not load.</LoadNote>
      )}
      {!draft.isAnyProject && projects?.length === 0 && gone.length === 0 && (
        <p className="m-0 text-2xs text-muted-foreground">This organization has no project yet.</p>
      )}
      {problems.projects && <FieldProblem>{problems.projects}</FieldProblem>}
    </div>
  )
}
