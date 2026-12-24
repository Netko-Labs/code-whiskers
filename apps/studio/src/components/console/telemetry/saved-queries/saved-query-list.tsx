import { Fragment, useState } from 'react'
import { DataGroupHeader, DataList } from '@/components/shared/data-list'
import type { SavedQuery } from '@/integrations/studio-api'
import { ConfirmDialog } from '../../shared/confirm-dialog'
import { ViewDialog } from '../../shared/saved-view'
import { type SavedQueryListProps, useSavedQueryActions } from './lib'
import { SavedQueryRow } from './saved-query-row'

export function SavedQueryList({ groups, wordsOf }: SavedQueryListProps) {
  const [editing, setEditing] = useState<SavedQuery | null>(null)
  const [deleting, setDeleting] = useState<SavedQuery | null>(null)
  const actions = useSavedQueryActions()
  const isMineOnly = groups.length === 1 && groups[0]?.key === 'mine'

  return (
    <>
      <DataList label="Saved queries">
        {groups.map((group) => (
          <Fragment key={group.key}>
            {!isMineOnly && <DataGroupHeader label={group.label} count={group.views.length} />}
            {group.views.map((saved) => (
              <SavedQueryRow
                key={saved.id}
                saved={saved}
                words={wordsOf(saved)}
                onEdit={setEditing}
                onDelete={setDeleting}
              />
            ))}
          </Fragment>
        ))}
      </DataList>
      {editing && (
        <ViewDialog
          isOpen
          onClose={() => setEditing(null)}
          title="Rename or share"
          description={`${wordsOf(editing)}.`}
          submitLabel="Save"
          initial={editing}
          onSubmit={({ name, isShared, installationId }) =>
            actions.update(editing, { name, isShared, installationId })
          }
        />
      )}
      {deleting && (
        <ConfirmDialog
          isOpen
          onOpenChange={(isOpen) => !isOpen && setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          confirmLabel="Delete view"
          isPending={actions.isDeleting}
          onConfirm={() =>
            void actions.remove(deleting).then((isDone) => isDone && setDeleting(null))
          }
        >
          {deleting.isShared && deleting.organization
            ? `Everyone in ${deleting.organization} loses it too. This cannot be undone.`
            : 'Only the view goes; what it shows stays. This cannot be undone.'}
        </ConfirmDialog>
      )}
    </>
  )
}
