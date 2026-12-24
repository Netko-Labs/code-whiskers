import { IconArrowRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Section } from '@/components/shared/page'
import { formatInteger } from '@/components/shared/stats'
import {
  type EventProps,
  errorInstantOf,
  LOG_WINDOW_MS,
  logsAround,
  NEAREST_LOGS,
  QUIET_LINK,
} from '../lib'
import { ShowMore } from '../shared/show-more'
import { EventLogRow } from './event-log-row'

/** What the services wrote during the same trace, timed against the error. */
export function EventLogs({ event }: EventProps) {
  const [isStartOpen, setStartOpen] = useState(false)
  const [isEndOpen, setEndOpen] = useState(false)
  const error = errorInstantOf(event)
  const { logs, traceId, receivedAt, totalLogs = logs.length } = event
  const folded = logsAround(logs, error, NEAREST_LOGS)
  const earlier = isStartOpen ? 0 : folded.earlier
  const later = isEndOpen ? 0 : folded.later

  return (
    <Section
      title="Logs from the same trace"
      actions={
        traceId && (
          <Link
            to="/console/live-logs"
            search={{
              traceId,
              from: receivedAt.getTime() - LOG_WINDOW_MS,
              to: receivedAt.getTime() + LOG_WINDOW_MS,
            }}
            className={QUIET_LINK}
          >
            {totalLogs > logs.length
              ? `All ${formatInteger(totalLogs)} in Live logs`
              : 'Open in Live logs'}
            <IconArrowRight className="size-3" stroke={1.75} />
          </Link>
        )
      }
    >
      <div className="dark flex flex-col gap-1 rounded-xl border border-border bg-canvas px-4 py-2 font-mono text-xs leading-5">
        <ShowMore count={earlier} what="earlier" onShow={() => setStartOpen(true)} />
        <ol className="m-0 grid list-none grid-cols-[52px_max-content_minmax(0,1fr)] gap-x-3 p-0 @2xl:grid-cols-[52px_fit-content(160px)_max-content_minmax(0,1fr)]">
          {logs.slice(earlier, logs.length - later).map((line, index) => (
            <EventLogRow key={index} line={line} error={error} />
          ))}
        </ol>
        <ShowMore count={later} what="later" onShow={() => setEndOpen(true)} />
      </div>
    </Section>
  )
}
