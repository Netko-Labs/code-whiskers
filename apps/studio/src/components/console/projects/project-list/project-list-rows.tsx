import { LongList } from '@/components/shared/data-list'
import { useMinute } from '@/shared/format-date'
import { FOOTER_NOTE, type ProjectListRowsProps } from './lib'
import { ProjectListHeader } from './project-list-header'
import { ProjectListRow } from './project-list-row'

export function ProjectListRows({ projects }: ProjectListRowsProps) {
  useMinute()
  return (
    <>
      <ProjectListHeader />
      <LongList
        label="Projects"
        noun="project"
        groups={[projects]}
        rowsOf={(all) => all}
        footer={FOOTER_NOTE}
      >
        {(_, rows) => rows.map((project) => <ProjectListRow key={project.id} project={project} />)}
      </LongList>
    </>
  )
}
