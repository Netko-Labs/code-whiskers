import { DataList, DataListHeader } from '@/components/shared/data-list'
import { COLUMN, FOOTER_NOTE, type ProjectListRowsProps } from './lib'
import { ProjectListRow } from './project-list-row'

export function ProjectListRows({ projects }: ProjectListRowsProps) {
  return (
    <>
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
      <DataList label="Projects">
        {projects.map((project) => (
          <ProjectListRow key={project.id} project={project} />
        ))}
      </DataList>
      <p className="m-0 px-gutter py-3 text-2xs text-faint">{FOOTER_NOTE}</p>
    </>
  )
}
