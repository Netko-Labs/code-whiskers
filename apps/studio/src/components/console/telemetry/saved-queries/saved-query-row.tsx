import { useState } from 'react'
import {
  DataRow,
  DataRowMeta,
  DataRowText,
  DataRowTrail,
  ROW_LINK,
} from '@/components/shared/data-list'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { audienceOf } from '../../shared/saved-view'
import { DeleteQueryDialog } from './delete-query-dialog'
import type { SavedQueryRowProps } from './lib'
import { SavedQueryLink } from './saved-query-link'
import { SavedQueryMenu } from './saved-query-menu'

export function SavedQueryRow({ saved, words, isDeleting, onEdit, onDelete }: SavedQueryRowProps) {
  const [isAsked, setAsked] = useState(false)
  const people = saved.isMine
    ? saved.isShared && audienceOf(saved)
    : `By ${saved.ownerName ?? 'a teammate'}`

  return (
    <DataRow>
      <DataRowText
        isWhole
        title={
          <SavedQueryLink saved={saved} className={ROW_LINK}>
            {saved.name}
          </SavedQueryLink>
        }
        description={
          <span title={words}>
            {words}
            {people && <span className="@min-2xl/list:hidden">. {people}</span>}
          </span>
        }
      />
      <DataRowTrail>
        {people && (
          <span
            title={people}
            className="max-w-48 truncate @max-2xl/list:hidden text-2xs text-muted-foreground"
          >
            {people}
          </span>
        )}
        <DataRowMeta isOptional className="w-9 text-right">
          <span title={`Saved ${formatDateTime(saved.createdAt)}`}>
            {formatAge(saved.createdAt)}
          </span>
        </DataRowMeta>
        {saved.isMine ? (
          <>
            <SavedQueryMenu saved={saved} onEdit={onEdit} onDelete={() => setAsked(true)} />
            <DeleteQueryDialog
              saved={saved}
              isOpen={isAsked}
              onOpenChange={setAsked}
              isPending={isDeleting}
              onDelete={onDelete}
            />
          </>
        ) : (
          <span className="size-control-sm shrink-0" />
        )}
      </DataRowTrail>
    </DataRow>
  )
}
