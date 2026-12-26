import { Input } from '@code-whiskers/ui/components/input'
import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { formatInteger } from '@/components/shared/stats'
import { offeredProjects, PROJECTS_OFFERED, type ProjectChipsProps } from './lib'

/** One chip per project; with more of them than fit a glance, a field finds the others by name. */
export function ProjectChips({ choices, chosenIds, isInvalid, onToggle }: ProjectChipsProps) {
  const [words, setWords] = useState('')
  const [keptIds, setKeptIds] = useState(chosenIds)
  const { offered, moreCount } = offeredProjects(choices, { keptIds, words })
  const isNote = moreCount > 0 || (words !== '' && offered.length === 0)

  const toggle = (projectId: string) => {
    setKeptIds((ids) => (ids.includes(projectId) ? ids : [...ids, projectId]))
    onToggle(projectId)
  }

  return (
    <>
      {choices.length > PROJECTS_OFFERED && (
        <Input
          type="search"
          aria-label="Find a project"
          placeholder="Find a project…"
          autoComplete="off"
          value={words}
          onChange={(event) => setWords(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            // It would save the rule.
            event.preventDefault()
            const [first] = offered
            if (words.trim() && first) toggle(first.id)
          }}
          className="w-60 max-w-full"
        />
      )}
      <div className="min-w-0 max-w-full">
        <div role="group" aria-label="Projects to watch" className="flex flex-wrap gap-1.5">
          {offered.map((project) => {
            const isChosen = chosenIds.includes(project.id)
            return (
              <button
                key={project.id}
                type="button"
                aria-pressed={isChosen}
                aria-invalid={isInvalid || undefined}
                onClick={() => toggle(project.id)}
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
        <div role="status">
          {isNote && (
            <p className="mt-2 mb-0 text-2xs text-muted-foreground">
              {offered.length === 0
                ? 'No project has that in its name.'
                : `${formatInteger(moreCount)} more: type a part of the name.`}
            </p>
          )}
        </div>
      </div>
    </>
  )
}
