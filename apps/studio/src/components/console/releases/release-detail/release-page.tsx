import { cn } from '@code-whiskers/ui/lib/utils'
import { ErrorState, NotFound } from '@/components/shared/empty-state'
import { PAGE_COLUMNS, Page } from '@/components/shared/page'
import { useMinute } from '@/shared/format-date'
import { MISSING_RELEASE, type ReleasePageProps, useReleaseDetail } from './lib'
import { ReleaseCommits } from './release-commits'
import { ReleaseContext } from './release-context'
import { ReleaseDeploys } from './release-deploys'
import { ReleaseHeader } from './release-header'
import { ReleaseIssues } from './release-issues'
import { ReleaseSkeleton } from './release-skeleton'

export function ReleasePage({ version, projectId }: ReleasePageProps) {
  const { detail, project, isMissing, isError, retry } = useReleaseDetail(projectId, version)
  useMinute()

  if (isMissing) {
    return (
      <NotFound
        noun="Release"
        description={MISSING_RELEASE}
        back={{ to: '/console/releases', label: 'All releases' }}
      />
    )
  }
  if (isError) {
    return <ErrorState isPageTitle title="The release did not load" onRetry={retry} />
  }
  if (!detail) {
    return (
      <>
        <h1 className="sr-only">Release {version}</h1>
        <ReleaseSkeleton />
      </>
    )
  }

  return (
    <Page className="@container">
      <ReleaseHeader detail={detail} projectName={project?.name ?? null} />
      <div className={cn(PAGE_COLUMNS, 'animate-enter-up')}>
        <div className="flex min-w-0 flex-col gap-8">
          <ReleaseIssues detail={detail} />
          <ReleaseCommits detail={detail} />
          <ReleaseDeploys detail={detail} />
        </div>
        <ReleaseContext detail={detail} />
      </div>
    </Page>
  )
}
