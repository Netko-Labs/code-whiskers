import { buttonVariants } from '@code-whiskers/ui/components/button'
import { Link } from '@tanstack/react-router'
import { EmptyState, ErrorState } from '@/components/shared/empty-state'
import { Page } from '@/components/shared/page'
import { MISSING_RELEASE, type ReleasePageProps, useReleaseDetail } from './lib'
import { ReleaseCommits } from './release-commits'
import { ReleaseContext } from './release-context'
import { ReleaseDeploys } from './release-deploys'
import { ReleaseHeader } from './release-header'
import { ReleaseIssues } from './release-issues'
import { ReleaseSkeleton } from './release-skeleton'

export function ReleasePage({ version, projectId }: ReleasePageProps) {
  const { detail, project, isMissing, isError, retry } = useReleaseDetail(projectId, version)

  if (isMissing) {
    return (
      <EmptyState
        isPageTitle
        expression="confused"
        title="Release not found"
        description={MISSING_RELEASE}
        action={
          <Link
            to="/console/releases"
            activeOptions={{ exact: true }}
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            All releases
          </Link>
        }
      />
    )
  }
  if (isError) {
    return (
      <ErrorState
        isPageTitle
        title="The release did not load"
        description="Whiskers did not answer. Nothing is lost; try again in a moment."
        onRetry={retry}
      />
    )
  }
  if (!detail) return <ReleaseSkeleton />

  return (
    <Page className="@container">
      <ReleaseHeader detail={detail} projectName={project?.name ?? null} />
      <div className="grid animate-enter-up gap-x-10 gap-y-8 px-gutter pt-4 pb-10 @5xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="flex min-w-0 flex-col gap-8">
          <ReleaseIssues detail={detail} list="new" />
          <ReleaseIssues detail={detail} list="regressed" />
          <ReleaseIssues detail={detail} list="resolved" />
          <ReleaseCommits detail={detail} />
          <ReleaseDeploys detail={detail} />
        </div>
        <ReleaseContext detail={detail} />
      </div>
    </Page>
  )
}
