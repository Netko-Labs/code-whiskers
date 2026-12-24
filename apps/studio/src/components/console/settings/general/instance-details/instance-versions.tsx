import { Skeleton } from '@code-whiskers/ui/components/skeleton'
import { SettingRow } from '@/components/shared/page'
import { StateText } from '../../shared/settings-ui'
import type { InstanceVersionsProps } from './lib'

/** Both apps ship from one commit, so two versions mean a deploy that did not finish. */
export function InstanceVersions({ versions, environment, isLoading }: InstanceVersionsProps) {
  const { studio, whiskers, isSplit } = versions

  return (
    <SettingRow
      label="Version"
      description={
        isSplit
          ? 'Studio and Whiskers run different ones. One of the two deploys did not go through'
          : environment && `Running as ${environment}`
      }
      className="px-0"
    >
      {isLoading ? (
        <Skeleton className="h-4 w-16" />
      ) : isSplit ? (
        <StateText state="broken" tone="warning" className="font-mono text-xs">
          studio {studio} · whiskers {whiskers}
        </StateText>
      ) : studio ? (
        <span className="font-mono text-xs">{studio}</span>
      ) : (
        <span className="text-muted-foreground text-ui">Unknown</span>
      )}
    </SettingRow>
  )
}
