import { cn } from '@code-whiskers/ui/lib/utils'
import { useNavigate } from '@tanstack/react-router'
import { PageTabs } from '@/components/shared/page'
import { Toolbar } from '@/components/shared/toolbar'
import { TopbarMeta } from '../../../console-topbar'
import {
  ALERTS_TABS,
  type AlertsToolbarProps,
  TABS_ABOVE_FILTERS,
  TABS_HEIGHT,
  troubleOf,
  useAlertCounts,
} from './lib'

/** What the three alert pages share: the way between them, and what is wrong on this one. */
export function AlertsToolbar({ tab, children }: AlertsToolbarProps) {
  const navigate = useNavigate()
  const counts = useAlertCounts()
  const trouble = troubleOf(tab, counts)

  return (
    <>
      {trouble && (
        <TopbarMeta>
          <span className="text-severity-error-ink">{trouble}</span>
        </TopbarMeta>
      )}
      <Toolbar>
        <PageTabs
          label="Alerts"
          placement="toolbar"
          className={cn(TABS_HEIGHT, children && TABS_ABOVE_FILTERS)}
          items={ALERTS_TABS.map((item) => ({
            key: item.key,
            label: item.label,
            count: counts[item.key],
            isActive: item.key === tab,
            onSelect: () => void navigate({ to: item.to }),
          }))}
        />
        {children && (
          <>
            <span aria-hidden className="flex-1 @max-[60rem]/toolbar:hidden" />
            {children}
          </>
        )}
      </Toolbar>
    </>
  )
}
