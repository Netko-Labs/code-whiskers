import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { QUIET_LINK } from '@/components/shared/text-link'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import type { IssueMetaProps } from '../lib'

/** Which project, its level when it is not the usual one, and from a pane the way to its page. */
export function IssueMeta({ issue, isPage }: IssueMetaProps) {
  const { data: projects, isPending } = useQuery({ ...whiskersProjectsQuery(), retry: false })
  const project = projects?.find(({ id }) => id === issue.projectId)

  return (
    <>
      {isPending && <Skeleton className="h-4 w-20" />}
      {project && (
        <Link
          to="/console/projects/$projectId"
          params={{ projectId: project.id }}
          className={QUIET_LINK}
        >
          {project.name}
        </Link>
      )}
      {issue.level !== 'error' && <span>{issue.level}</span>}
      {!isPage && (
        <Link
          to="/console/issues/$issueId"
          params={{ issueId: issue.id }}
          title="Open the issue on its own page"
          className={`${QUIET_LINK} font-mono`}
        >
          {issue.id.slice(0, 8)}
        </Link>
      )}
    </>
  )
}
