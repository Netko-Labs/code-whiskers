import { DataListHeader } from '@/components/shared/data-list'
import { COLUMN } from './lib'

export function ProjectListHeader() {
  return (
    <div aria-hidden className="@container/list">
      <DataListHeader className="@max-2xl/list:hidden">
        <span className="w-4 shrink-0" />
        <span className="flex-1">Project</span>
        <span className={COLUMN.state}>State</span>
        <span className={COLUMN.issues}>Open issues</span>
        <span className={COLUMN.signal}>Last error</span>
        <span className={COLUMN.signal}>Last log</span>
        <span className={COLUMN.signal}>Last trace</span>
      </DataListHeader>
    </div>
  )
}
