import { cn } from '@code-whiskers/ui/lib/utils'
import { DataRow, DataRowLead, DataRowMeta, DataRowText } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { deployRing } from '../../shared/ring-state'
import { hostOf, type ReleaseDeployRowProps } from './lib'

export function ReleaseDeployRow({ deploy }: ReleaseDeployRowProps) {
  const { label, ...ring } = deployRing(deploy)

  return (
    <DataRow className="hover:bg-transparent">
      <DataRowLead>
        <StateRing {...ring} />
      </DataRowLead>
      <DataRowText
        title={deploy.environment}
        description={deploy.name ? `${label} · ${deploy.name}` : label}
      />
      {deploy.url && (
        <a
          href={deploy.url}
          target="_blank"
          rel="noreferrer"
          title={deploy.url}
          className={cn(QUIET_LINK, 'tap-room max-w-40 truncate text-2xs text-muted-foreground')}
        >
          {hostOf(deploy.url)}
        </a>
      )}
      <DataRowMeta className="w-9 text-right">
        <time dateTime={deploy.deployedAt.toISOString()} title={formatDateTime(deploy.deployedAt)}>
          {formatAge(deploy.deployedAt)}
        </time>
      </DataRowMeta>
    </DataRow>
  )
}
