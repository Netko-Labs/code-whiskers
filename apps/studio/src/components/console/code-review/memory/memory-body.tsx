import { ErrorState } from '@/components/shared/empty-state'
import { useMinute } from '@/shared/format-date'
import { ConnectGithub } from '../../shared/connect-github'
import { useIsScopeUnknown } from '../../shared/console-scope'
import { ScopeNotFound } from '../../shared/scope-empty'
import { draftOf, isShown, type MemoryBodyProps } from './lib'
import { MemoryActivityList } from './memory-activity'
import { MemoryElsewhere, MemoryEmpty, MemoryNoMatch, MemoryNothing } from './memory-empty'
import { MemoryList } from './memory-list'
import { MemorySkeleton } from './memory-skeleton'

/** Every answer the page can give, each its own: loading, failed, nothing yet, nothing here, the notes. */
export function MemoryBody({ state, view, onEdit }: MemoryBodyProps) {
  useMinute()
  const isUnknown = useIsScopeUnknown()
  const { scope } = view.filter
  const hasNotes = view.inScope.active.length + view.inScope.retired.length > 0

  if (state.isLoading) return <MemorySkeleton tab={view.tab} />
  if (state.isError) {
    return <ErrorState title="Memory did not load" onRetry={state.retry} />
  }
  if (state.organizations.length === 0) return <ConnectGithub subject="Notes" />
  if (scope.isGone) return <ScopeNotFound scope={scope} />
  if (!view.canWrite) return <MemoryElsewhere scope={scope} />
  if (isUnknown && !hasNotes) return <ScopeNotFound scope={scope} />
  if (view.tab === 'activity') return <MemoryActivityList view={view} state={state} />

  const inScope = view.inScope[view.tab]
  const shown = inScope.filter((note) => isShown(note, view.filter))
  if (state.notes.length === 0 && view.tab === 'active') {
    return <MemoryEmpty onWrite={(seed) => onEdit(view.blank(seed))} />
  }
  if (inScope.length === 0) {
    return <MemoryNothing view={view} onWrite={() => onEdit(view.blank())} />
  }
  if (shown.length === 0) return <MemoryNoMatch view={view} />
  return <MemoryList notes={shown} tab={view.tab} onEdit={(note) => onEdit(draftOf(note))} />
}
