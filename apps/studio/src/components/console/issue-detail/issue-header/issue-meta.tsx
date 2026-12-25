import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ButtonKey } from '@/components/shared/kbd'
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
          aria-keyshortcuts="Enter"
          className={`${QUIET_LINK} inline-flex items-center gap-1.5`}
        >
          Open the issue
          <ButtonKey name="enter" />
        </Link>
      )}
    </>
  )
}
