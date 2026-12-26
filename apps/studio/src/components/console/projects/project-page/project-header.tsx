import { PageHeader } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { formatAgo, formatDateTime } from '@/shared/format-date'
import { projectRing } from '../../shared/ring-state'
import { headlineOf, type ProjectSectionProps } from './lib'

export function ProjectHeader({ project }: ProjectSectionProps) {
  return (
    <PageHeader
      lead={<StateRing {...projectRing(project)} label={undefined} size="lg" />}
      title={project.name}
      description={<span className="text-foreground">{headlineOf(project)}</span>}
      meta={
        <>
          {project.repository && (
            <a
              href={`https://github.com/${project.repository}`}
              target="_blank"
              rel="noreferrer"
              className={QUIET_LINK}
            >
              {project.repository}
            </a>
          )}
          <span title={formatDateTime(project.createdAt)}>
            created {formatAgo(project.createdAt)}
          </span>
        </>
      }
    />
  )
}
