import { countOf } from '@/components/shared/stats'
import { StateRing, TONE_DOT } from '@/components/shared/status'
import { shortRelease } from '../../shared/issue-lifecycle'
import { bucketName, clockOf, KNOWN_FILL, type TimelineReadoutProps } from '../lib'

const ROW = 'flex items-center gap-2'
const LEAD = 'flex w-3 shrink-0 justify-center'

/** Everything that happened in one column, beside the pointer and never past the edge. */
export function TimelineReadout({ bucket, tone, period, position }: TimelineReadoutProps) {
  const { events, isTrouble, releases, moments } = bucket

  return (
    <div
      aria-hidden
      style={{
        left: `calc(var(--lane-label) + (100% - var(--lane-label)) * ${position})`,
        transform: `translateX(${position > 0.5 ? 'calc(-100% - 16px)' : '16px'})`,
      }}
      className="pointer-events-none absolute top-8 z-20 flex w-max max-w-[min(280px,60%)] flex-col gap-1.5 rounded-lg bg-popover px-3 py-2.5 text-2xs text-popover-foreground shadow-overlay"
    >
      <span className="font-mono text-muted-foreground">{bucketName(bucket, period)}</span>
      <span className={ROW}>
        <span className={LEAD}>
          <span className={`size-2 rounded-[2px] ${isTrouble ? TONE_DOT[tone] : KNOWN_FILL}`} />
        </span>
        {events === 0 ? 'No events' : countOf(events, 'event')}
      </span>
      {releases.map((release) => (
        <span key={release} className={ROW}>
          <span className={LEAD}>
            <span className="size-1.5 rotate-45 rounded-[1px] bg-foreground" />
          </span>
          <span className="min-w-0 truncate">
            First seen in <span className="font-mono">{shortRelease(release)}</span>
          </span>
        </span>
      ))}
      {moments.map(({ at, what, ring }) => (
        <span key={what} className={ROW}>
          <span className={LEAD}>
            <StateRing {...ring} size="sm" />
          </span>
          {ring.label} at {clockOf(at)}
        </span>
      ))}
    </div>
  )
}
