import { useNavigate } from '@tanstack/react-router'
import { PageTabs } from '@/components/shared/page'
import { Toolbar } from '@/components/shared/toolbar'
import { TopbarNote } from '../../../console-topbar'
import { ScopePicker } from '../../../scope-picker'
import { ALERTS_TABS, type AlertsToolbarProps, troubleOf, useAlertCounts } from './lib'

/** What the three alert pages share: where they look, the way between them, and what is wrong here. */
export function AlertsToolbar({ tab, isScoped = true, children }: AlertsToolbarProps) {
  const navigate = useNavigate()
  const counts = useAlertCounts()
  const trouble = troubleOf(tab, counts)

  return (
    <>
      {trouble && <TopbarNote isTrouble>{trouble}</TopbarNote>}
      <Toolbar>
        {isScoped && !counts.isBare && <ScopePicker />}
        <PageTabs
          label="Alerts"
          placement="toolbar"
          items={ALERTS_TABS.map((item) => ({
            key: item.key,
            label: item.label,
            count: counts[item.key],
            isActive: item.key === tab,
            onSelect: () => void navigate({ to: item.to }),
          }))}
        />
        {children}
      </Toolbar>
    </>
  )
}
