import { Fragment } from 'react'
import { DataGroupHeader, LongList } from '@/components/shared/data-list'
import { useMinute } from '@/shared/format-date'
import { MERGE_HINT } from '../../shared/console-ui'
import { useDialogSubject } from '../../shared/form-dialog'
import { type RepositoryListProps, useRepositoryChange } from './lib'
import { RepositoryListHeader } from './repository-list-header'
import { RepositoryRow } from './repository-row'
import { RepositorySheet } from './repository-sheet'

export function RepositoryList({ list }: RepositoryListProps) {
  const change = useRepositoryChange()
  const sheet = useDialogSubject<number>()
  useMinute()

  return (
    <>
      <RepositoryListHeader />
      <LongList
        label="Repositories"
        noun="repository"
        many="repositories"
        groups={list.groups}
        rowsOf={({ entries }) => entries}
        footer={`The first push of a pull request is always read, docs or not. ${MERGE_HINT}.`}
      >
        {({ owner, entries }, rows) => (
          <Fragment key={owner}>
            <DataGroupHeader label={owner} count={entries.length} />
            {rows.map((entry) => (
              <RepositoryRow
                key={entry.repository.id}
                entry={entry}
                isReviewPending={list.reviews === 'pending'}
                onChange={change}
                onOpen={() => sheet.open(entry.repository.id)}
              />
            ))}
          </Fragment>
        )}
      </LongList>
      <RepositorySheet
        entry={list.entries.find(({ repository }) => repository.id === sheet.subject)}
        isOpen={sheet.isOpen}
        close={sheet.close}
        onChange={change}
      />
    </>
  )
}
