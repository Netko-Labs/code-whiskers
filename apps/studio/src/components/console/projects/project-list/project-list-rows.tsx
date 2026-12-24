import { DataList, DataListFooter } from '@/components/shared/data-list'
import { FOOTER_NOTE, type ProjectListRowsProps } from './lib'
import { ProjectListHeader } from './project-list-header'
import { ProjectListRow } from './project-list-row'

export function ProjectListRows({ projects }: ProjectListRowsProps) {
  return (
    <>
      <ProjectListHeader />
      <DataList label="Projects">
        {projects.map((project) => (
          <ProjectListRow key={project.id} project={project} />
        ))}
      </DataList>
      <DataListFooter>{FOOTER_NOTE}</DataListFooter>
    </>
  )
}
