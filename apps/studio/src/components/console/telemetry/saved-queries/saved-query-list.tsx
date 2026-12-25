import { Fragment } from 'react'
import { DataGroupHeader, LongList } from '@/components/shared/data-list'
import type { SavedQuery } from '@/integrations/studio-api'
import { useMinute } from '@/shared/format-date'
import { useDialogSubject } from '../../shared/form-dialog'
import { ViewDialog } from '../../shared/saved-view'
import { type SavedQueryListProps, useSavedQueryActions } from './lib'
import { SavedQueryRow } from './saved-query-row'

export function SavedQueryList({ groups, wordsOf, preferredTeam }: SavedQueryListProps) {
  const editing = useDialogSubject<SavedQuery>()
  const { subject: saved } = editing
  const actions = useSavedQueryActions()
  useMinute()
  const isMineOnly = groups.length === 1 && groups[0]?.key === 'mine'

  return (
    <>
      <LongList
        label="Saved queries"
        noun="saved query"
        many="saved queries"
        groups={groups}
        rowsOf={({ views }) => views}
      >
        {(group, rows) => (
          <Fragment key={group.key}>
            {!isMineOnly && <DataGroupHeader label={group.label} count={group.views.length} />}
            {rows.map((view) => (
              <SavedQueryRow
                key={view.id}
                saved={view}
                words={wordsOf(view)}
                isDeleting={actions.isDeleting}
                onEdit={editing.open}
                onDelete={actions.remove}
              />
            ))}
          </Fragment>
        )}
      </LongList>
      {saved && (
        <ViewDialog
          isOpen={editing.isOpen}
          onClose={editing.close}
          title="Rename or share"
          description={`${wordsOf(saved)}.`}
          submitLabel="Save query"
          initial={saved}
          preferredTeam={preferredTeam}
          onSubmit={({ name, isShared, installationId }) =>
            actions.update(saved, { name, isShared, installationId })
          }
        />
      )}
    </>
  )
}
