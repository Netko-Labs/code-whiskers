import { WayOn } from '@/components/shared/text-link'
import { TURNED_AWAY_RING } from '../../shared/ring-state'
import { SettingsRow, SettingsRowRing } from '../../shared/settings-ui'
import type { ProjectRefusalProps } from './lib'

export function ProjectRefusal({ words }: ProjectRefusalProps) {
  return (
    <SettingsRow>
      <SettingsRowRing ring={TURNED_AWAY_RING} />
      <span className="min-w-0 flex-1 text-pretty text-ui">{words}</span>
      <WayOn to="/console/settings/general" hash="limits">
        Change the limit
      </WayOn>
    </SettingsRow>
  )
}
