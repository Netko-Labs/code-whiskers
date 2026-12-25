import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from '@code-whiskers/ui/components/command'
import { useState } from 'react'
import { LoadNote, nothingMatches } from '@/components/shared/empty-state'
import { WayOn } from '@/components/shared/text-link'
import { matchOf } from '@/shared/text-match'
import { EVERYTHING, type ScopeChoice, type ScopeMenuProps } from './lib'
import { ScopeRow } from './scope-row'

/** Repositories first, those that need somebody on top; typing narrows them, Enter picks. */
export function ScopeMenu({ choices, onClose }: ScopeMenuProps) {
  const [query, setQuery] = useState('')
  const { all, repositories, projects, current, state, pick, retry } = choices

  function choose({ value }: ScopeChoice) {
    onClose()
    pick(value)
  }

  function rows(list: ScopeChoice[]) {
    return list.map((choice) => (
      <ScopeRow
        key={choice.value ?? EVERYTHING}
        choice={choice}
        isCurrent={choice.value?.toLowerCase() === current.value?.toLowerCase()}
        onPick={choose}
      />
    ))
  }

  return (
    <Command
      loop
      label="Find a repository"
      defaultValue={current.value ?? EVERYTHING}
      filter={(_id, search, words) => matchOf(search, words ?? [])}
      className="rounded-none! bg-transparent p-0"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Find a repository…"
        className="h-10 text-ui"
      />
      <CommandList label="Scope" className="max-h-80 py-1">
        <CommandGroup className="pb-0">{rows([all])}</CommandGroup>
        {repositories.length > 0 && (
          <CommandGroup
            heading={
              <span className="flex justify-between pr-6">
                Repositories
                {!!all.count && <span aria-hidden>Need you</span>}
              </span>
            }
          >
            {rows(repositories)}
          </CommandGroup>
        )}
        {projects.length > 0 && (
          <CommandGroup heading="Projects without a repository">{rows(projects)}</CommandGroup>
        )}
      </CommandList>
      <div role="status">
        <CommandEmpty className="py-6">{nothingMatches(query)}</CommandEmpty>
      </div>
      {state !== 'ready' && (
        <LoadNote
          isPending={state === 'loading'}
          onRetry={state === 'failed' ? retry : undefined}
          className="border-border border-t px-4 py-2.5"
        >
          {state === 'loading' ? 'Loading repositories…' : 'Some repositories did not load.'}
        </LoadNote>
      )}
      {(projects.length > 0 || (state === 'ready' && repositories.length === 0)) && (
        <p className="m-0 border-border border-t px-4 py-2.5">
          {projects.length > 0 ? (
            <WayOn to="/console/projects" onClick={onClose}>
              Link a project to its repository
            </WayOn>
          ) : (
            <WayOn to="/console/repositories" onClick={onClose}>
              Connect a repository
            </WayOn>
          )}
        </p>
      )}
    </Command>
  )
}
