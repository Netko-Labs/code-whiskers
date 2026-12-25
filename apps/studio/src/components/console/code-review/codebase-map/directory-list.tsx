import { DataList, DataListFooter } from '@/components/shared/data-list'
import { repositoryLabels } from '../shared/repository-scope'
import { DirectoryListHeader } from './directory-list-header'
import { DirectoryRow } from './directory-row'
import type { DirectoryListProps } from './lib'

export function DirectoryList({ rows, scale, scope }: DirectoryListProps) {
  const nameOf = repositoryLabels(
    scope,
    rows.map(({ repository }) => repository),
  )

  return (
    <>
      <DirectoryListHeader />
      <DataList label="Directories">
        {rows.map((spot) => (
          <DirectoryRow
            key={`${spot.repository}:${spot.directory}`}
            spot={spot}
            repository={nameOf(spot.repository)}
            scale={scale}
          />
        ))}
      </DataList>
      <DataListFooter>
        A tick is one finding of the last 90 days, fixed or not: the taller, the worse. Owners come
        from the CODEOWNERS file of each repository.
      </DataListFooter>
    </>
  )
}
