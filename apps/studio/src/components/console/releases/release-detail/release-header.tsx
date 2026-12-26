import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { PageHeader } from '@/components/shared/page'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { formatAgo, formatDateTime } from '@/shared/format-date'
import { projectScopeValue } from '../../shared/console-scope'
import { shortRelease } from '../../shared/issue-lifecycle'
import { releaseRing } from '../../shared/ring-state'
import { outcomeSentence, type ReleaseHeaderProps, whereSentence } from './lib'

/** The answer first: did it break something, and is it out. */
export function ReleaseHeader({ detail, projectName }: ReleaseHeaderProps) {
  const { release, stats } = detail

  return (
    <PageHeader
      lead={
        <StateRing {...releaseRing({ ...stats, environments: detail.environments })} size="lg" />
      }
      title={
        <span className="break-all font-mono" title={release.version}>
          {shortRelease(release.version)}
        </span>
      }
      description={
        <span className="text-foreground">
          {outcomeSentence(detail)} {whereSentence(detail)}
        </span>
      }
      meta={
        <>
          <Link
            to="/console/projects/$projectId"
            params={{ projectId: release.projectId }}
            className={QUIET_LINK}
          >
            {projectName ?? `Project ${release.projectId}`}
          </Link>
          <span title={formatDateTime(release.firstSeen)}>
            first seen {formatAgo(release.firstSeen)}
          </span>
        </>
      }
      actions={
        stats.issues > 0 && (
          <Link
            to="/console/issues"
            search={{
              status: 'all',
              release: release.version,
              scope: projectScopeValue(release.projectId),
            }}
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            See issues
          </Link>
        )
      }
    />
  )
}
