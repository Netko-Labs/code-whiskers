import { Link } from '@tanstack/react-router'
import { DataList, DataListFooter } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { countOf, formatInteger } from '@/components/shared/stats'
import { INLINE_LINK } from '@/components/shared/text-link'
import { type ReleaseSectionProps, useReleaseDeploys } from './lib'
import { ReleaseDeployRow } from './release-deploy-row'

export function ReleaseDeploys({ detail }: ReleaseSectionProps) {
  const deploys = useReleaseDeploys(detail)

  if (deploys.total === 0) {
    return (
      <Section title="Deploys">
        <p className="m-0 text-muted-foreground text-ui">
          No deploy of it was reported.{' '}
          <Link
            to="/console/projects/$projectId"
            params={{ projectId: detail.release.projectId }}
            hash="deploys"
            className={INLINE_LINK}
          >
            Report the next one from CI
          </Link>
        </p>
      </Section>
    )
  }
  return (
    <Section
      title="Deploys"
      actions={
        <span className="text-2xs text-muted-foreground tabular-nums">
          {countOf(deploys.total, 'deploy')}
        </span>
      }
    >
      <DataList label="Deploys" isInset>
        {deploys.rows.map((deploy) => (
          <ReleaseDeployRow key={deploy.id} deploy={deploy} />
        ))}
      </DataList>
      {deploys.hasMore && (
        <DataListFooter
          isInset
          more={{
            noun: 'deploys',
            isLoading: deploys.isLoading,
            isError: deploys.isError,
            onMore: deploys.showMore,
          }}
        >
          {formatInteger(deploys.rows.length)} of {countOf(deploys.total, 'deploy')}
        </DataListFooter>
      )}
    </Section>
  )
}
