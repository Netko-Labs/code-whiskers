import { DataListHeader } from '@/components/shared/data-list'
import { COLUMN } from './lib'

export function RepositoryListHeader() {
  return (
    <div aria-hidden className="@container/list">
      <DataListHeader className="@max-4xl/list:hidden">
        <span className="flex-1">Repository</span>
        <span className={COLUMN.review}>Last review</span>
        <span className={COLUMN.reviews}>Reviews</span>
        <span className={COLUMN.docs}>Docs-only pushes</span>
        <span className={COLUMN.merging}>Who merges</span>
      </DataListHeader>
    </div>
  )
}
