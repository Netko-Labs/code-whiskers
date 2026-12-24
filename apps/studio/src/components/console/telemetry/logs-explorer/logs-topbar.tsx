import { Button } from '@code-whiskers/ui/components/button'
import { IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react'
import { TopbarActions, TopbarNote } from '../../console-topbar'
import { SaveViewButton } from '../../shared/saved-view'
import { boundsOf } from '../shared/telemetry-time'
import { WindowStatus } from '../shared/window-status'
import { LOG_RANGE_FALLBACK, type LogsTopbarProps, parseLogSearch, suggestViewName } from './lib'

/** Pausing pins the window on screen; going live lets it slide with now again. */
export function LogsTopbar({ explorer, isUnused }: LogsTopbarProps) {
  const { isLive, search, update } = explorer
  const Icon = isLive ? IconPlayerPause : IconPlayerPlay
  const label = isLive ? 'Pause' : 'Go live'

  return (
    <>
      <TopbarNote>
        <WindowStatus search={search} />
      </TopbarNote>
      {!isUnused && (
        <TopbarActions>
          <Button
            size="sm"
            variant="outline"
            aria-label={label}
            onClick={() =>
              update(
                isLive ? boundsOf(search, LOG_RANGE_FALLBACK) : { from: undefined, to: undefined },
              )
            }
            className="max-md:size-control-sm max-md:px-0"
          >
            <Icon className="size-3.5" stroke={1.75} />
            <span className="max-md:hidden">{label}</span>
          </Button>
          <SaveViewButton
            section="live-logs"
            params={{ ...search }}
            read={parseLogSearch}
            suggestion={suggestViewName(search)}
          />
        </TopbarActions>
      )}
    </>
  )
}
