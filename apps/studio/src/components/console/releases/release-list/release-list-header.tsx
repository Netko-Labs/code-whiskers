import { DataListHeader } from '@/components/shared/data-list'
import { COLUMN } from './lib'

export function ReleaseListHeader() {
  return (
    <div aria-hidden className="@container/list">
      <DataListHeader className="@max-2xl/list:hidden">
        <span className="w-4 shrink-0" />
        <span className="flex-1">Version</span>
        <span className={COLUMN.outcome}>Issues</span>
        <span className={COLUMN.events}>Events, 14 days</span>
        <span className={COLUMN.places}>Where it runs</span>
        <span className={COLUMN.age}>Age</span>
      </DataListHeader>
    </div>
  )
}
