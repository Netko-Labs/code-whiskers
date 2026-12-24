import { DataRow, DataRowLead, DataRowMeta, DataRowText } from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { deployRing } from '../../shared/ring-state'
import { hostOf, type ReleaseDeployRowProps, TEXT_LINK } from './lib'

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
          className={`${TEXT_LINK} max-w-40 truncate text-2xs text-muted-foreground hover:text-foreground`}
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
