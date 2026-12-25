import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
} from '@code-whiskers/ui/components/command'
import { StateRing } from '@/components/shared/status'
import { matchOf } from '@/shared/text-match'
import { useFinalFocus } from '../shared/page-focus'
import { useConsoleStore } from '../use-console-store'
import { PALETTE_PLACEHOLDER, usePalette } from './lib'
import { PaletteKeys } from './palette-keys'
import { PaletteRow } from './palette-row'

/** Finds anything by name. "Nothing matches" is only said once everything was searched. */
export function CommandPalette() {
  const { isOpen, query, setQuery, sections, isSearching, trouble, open } = usePalette()

  return (
    <CommandDialog
      open={isOpen}
      onOpenChange={useConsoleStore.getState().setPaletteOpen}
      onOpenChangeComplete={(next) => !next && setQuery('')}
      finalFocus={useFinalFocus(isOpen)}
      title="Command menu"
      description="Search issues and pull requests, jump to a page or run an action"
    >
      <Command
        loop
        label="Search or jump to"
        filter={(_id, search, words) => matchOf(search, words ?? [])}
        className="rounded-none! bg-transparent p-0"
      >
        <CommandInput value={query} onValueChange={setQuery} placeholder={PALETTE_PLACEHOLDER}>
          {isSearching && (
            <span className="shrink-0 animate-enter [animation-delay:300ms] [animation-fill-mode:both]">
              <StateRing state="running" size="sm" label="Searching" />
            </span>
          )}
        </CommandInput>
        <CommandList label="Results" className="py-1">
          {sections.map(({ group, commands }) => (
            <CommandGroup key={group} heading={group}>
              {commands.map((command) => (
                <PaletteRow key={command.id} command={command} onOpen={open} />
              ))}
            </CommandGroup>
          ))}
        </CommandList>
        <div role="status">
          {trouble ? (
            <p className="m-0 px-4 py-3 text-muted-foreground text-ui">{trouble}</p>
          ) : (
            <CommandEmpty>
              {isSearching ? 'Searching…' : `Nothing matches “${query.trim()}”.`}
            </CommandEmpty>
          )}
        </div>
        <PaletteKeys />
      </Command>
    </CommandDialog>
  )
}
