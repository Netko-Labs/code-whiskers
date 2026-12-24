import { Button } from '@code-whiskers/ui/components/button'
import { Page } from '@/components/shared/page'
import { NewLabel, TopbarActions } from '../../console-topbar'
import { type MemoryPageProps, useMemory, useMemoryView, useNoteDialog } from './lib'
import { MemoryBody } from './memory-body'
import { MemoryNoteDialog } from './memory-note-dialog'
import { MemoryToolbar } from './memory-toolbar'

/** What the reviewer believes about the code, where it came from, and the way to correct it. */
export function MemoryPage({ search }: MemoryPageProps) {
  const state = useMemory()
  const view = useMemoryView(search, state)
  const dialog = useNoteDialog()
  const isEmptyInUse = view.isKnown && view.tab === 'active' && view.inScope.active.length === 0
  const { isLoading } = state

  return (
    <Page>
      {(isLoading || (view.canWrite && !isEmptyInUse)) && (
        <TopbarActions>
          <Button
            ref={dialog.addButton}
            size="sm"
            disabled={isLoading}
            onClick={() => dialog.open(view.blank())}
          >
            <NewLabel thing="note" />
          </Button>
        </TopbarActions>
      )}
      {(state.organizations.length > 0 || !view.isKnown) && <MemoryToolbar view={view} />}
      <MemoryBody state={state} view={view} onEdit={dialog.open} />
      <MemoryNoteDialog dialog={dialog} state={state} />
    </Page>
  )
}
