import { DataRow, DataRowMeta, DataRowText, ROW_LINK } from '@/components/shared/data-list'
import { formatAge } from '@/shared/format-date'
import { audienceOf } from '../../shared/saved-view'
import type { SavedQueryRowProps } from './lib'
import { SavedQueryLink } from './saved-query-link'
import { SavedQueryMenu } from './saved-query-menu'

export function SavedQueryRow({ saved, words, onEdit, onDelete }: SavedQueryRowProps) {
  const people = saved.isMine
    ? saved.isShared && audienceOf(saved)
    : `By ${saved.ownerName ?? 'a teammate'}`

  return (
    <DataRow density="auto" className="py-1">
      <DataRowText
        title={
          <SavedQueryLink saved={saved} className={ROW_LINK}>
            {saved.name}
          </SavedQueryLink>
        }
        description={
          <span className="@max-2xl/list:whitespace-normal" title={words}>
            {words}
            {people && <span className="@min-2xl/list:hidden">. {people}</span>}
          </span>
        }
      />
      {people && (
        <span
          title={people}
          className="max-w-48 shrink-0 truncate @max-2xl/list:hidden text-2xs text-muted-foreground"
        >
          {people}
        </span>
      )}
      <DataRowMeta isOptional className="w-9 text-right">
        {formatAge(saved.createdAt)}
      </DataRowMeta>
      {saved.isMine ? (
        <SavedQueryMenu saved={saved} onEdit={onEdit} onDelete={onDelete} />
      ) : (
        <span className="size-control-sm shrink-0" />
      )}
    </DataRow>
  )
}
