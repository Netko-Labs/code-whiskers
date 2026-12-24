import { PageHeader } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { formatAgo, formatDateTime } from '@/shared/format-date'
import { projectRing } from '../../shared/ring-state'
import { headlineOf, type ProjectSectionProps } from './lib'

export function ProjectHeader({ project }: ProjectSectionProps) {
  return (
    <PageHeader
      lead={<StateRing {...projectRing(project)} label={undefined} size="lg" className="mt-1.5" />}
      title={project.name}
      description={headlineOf(project)}
      meta={
        <>
          {project.repository && (
            <a
              href={`https://github.com/${project.repository}`}
              target="_blank"
              rel="noreferrer"
              className="focus-ring rounded-sm font-mono underline-offset-4 hover:underline"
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
