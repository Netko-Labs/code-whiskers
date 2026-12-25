import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { SettingRow } from '@/components/shared/page'
import { formatAgo, useMinute } from '@/shared/format-date'
import { CopyButton } from '../../../shared/copy-text'
import { SettingsSection, StateText } from '../../../shared/settings-ui'
import { InstanceName } from './instance-name'
import { InstanceSetup } from './instance-setup'
import { InstanceVersions } from './instance-versions'
import { useInstanceDetails } from './lib'

export function InstanceDetails() {
  const { baseUrl, environment, worker, checkedAt, versions, isLoading } = useInstanceDetails()
  useMinute()

  return (
    <SettingsSection id="instance" title="Instance">
      <InstanceName />
      <SettingRow
        label="Address"
        description={
          <>
            From <span className="font-mono">BASE_URL</span>. Sign-in, webhooks and DSNs use it
          </>
        }
      >
        {baseUrl ? (
          <>
            <span className="min-w-0 truncate font-mono text-xs [font-variant-ligatures:none]">
              {baseUrl}
            </span>
            <CopyButton value={baseUrl} what="Address" />
          </>
        ) : isLoading ? (
          <Skeleton className="h-4 w-48" />
        ) : (
          <span className="text-muted-foreground text-ui">Unknown</span>
        )}
      </SettingRow>
      <SettingRow
        label="Whiskers"
        description={
          checkedAt
            ? `Reviews, errors, logs and traces. Asked ${formatAgo(checkedAt)}`
            : 'Reviews, errors, logs and traces'
        }
      >
        {worker ? (
          <StateText state={worker.state} tone={worker.tone} className="text-ui">
            {worker.text}
          </StateText>
        ) : (
          <Skeleton className="h-4 w-28" />
        )}
      </SettingRow>
      <InstanceVersions versions={versions} environment={environment} isLoading={isLoading} />
      <InstanceSetup />
    </SettingsSection>
  )
}
