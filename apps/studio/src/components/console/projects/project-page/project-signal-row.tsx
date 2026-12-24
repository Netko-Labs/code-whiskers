import { WayOn } from '@/components/shared/text-link'
import { projectScopeValue } from '../../shared/console-scope'
import { signalRing } from '../../shared/ring-state'
import { SettingsRow, SettingsRowRing } from '../../shared/settings-ui'
import type { SignalRowProps } from './lib'

/** What came opens where it is listed; what never came opens the steps that send it. */
export function ProjectSignalRow({ projectId, row }: SignalRowProps) {
  return (
    <SettingsRow>
      <SettingsRowRing ring={signalRing(row.at ?? null)} />
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 text-ui">
        <span className="w-12 font-medium">{row.label}</span>
        <span className="text-muted-foreground">{row.words}</span>
      </span>
      {row.at === null ? (
        <WayOn
          to="/console/projects/$projectId/setup"
          params={{ projectId }}
          search={{ platform: row.platform }}
        >
          Set up
        </WayOn>
      ) : (
        <WayOn to={row.path} search={{ scope: projectScopeValue(projectId) }}>
          {row.action}
        </WayOn>
      )}
    </SettingsRow>
  )
}
