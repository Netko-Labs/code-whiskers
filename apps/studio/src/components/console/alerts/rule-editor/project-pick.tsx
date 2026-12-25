import { cn } from '@code-whiskers/ui/lib/utils'
import { LoadNote } from '@/components/shared/empty-state'
import { Segmented } from '@/components/shared/toolbar'
import { FieldProblem } from '../../shared/form-field'
import type { StepProps } from './lib'

/** Every project is a choice of its own: emptying the list asks for one, it never means "all". */
export function ProjectPick({ model }: StepProps) {
  const { draft, dispatch, projects, problems } = model
  const known = projects ?? []
  const gone = draft.projectIds.filter((id) => !known.some((project) => project.id === id))
  const options = [...known, ...gone.map((id) => ({ id, name: `project ${id}` }))]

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
        <div role="group" aria-label="Projects to watch" className="flex flex-wrap gap-1.5">
          {options.map((project) => {
            const isChosen = draft.projectIds.includes(project.id)
            return (
              <button
                key={project.id}
                type="button"
                aria-pressed={isChosen}
                aria-invalid={problems.projects ? true : undefined}
                onClick={() => dispatch({ kind: 'toggle-project', projectId: project.id })}
                className={cn(
                  'focus-ring tap-area inline-flex h-control-sm max-w-full items-center rounded-md border px-2.5 text-2xs transition-colors duration-fast',
                  isChosen
                    ? 'border-foreground/40 bg-surface-selected font-medium text-foreground'
                    : 'border-border text-muted-foreground hover:text-foreground',
                )}
              >
                <span className="truncate">{project.name}</span>
              </button>
            )
          })}
        </div>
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
