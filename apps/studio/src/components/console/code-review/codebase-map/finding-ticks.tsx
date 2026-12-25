import { TONE_STROKE } from '@/components/shared/status'
import { severityTone } from '../../shared/ring-state'
import {
  type FindingTicksProps,
  severityTicks,
  severityWords,
  TICK_PITCH,
  TICK_WIDTH,
  TICKS_HEIGHT,
} from './lib'

/** One tick per finding on the scale of the busiest directory, so the lengths compare. */
export function FindingTicks({ counts, scale }: FindingTicksProps) {
  return (
    <svg
      role="img"
      aria-label={severityWords(counts)}
      viewBox={`0 0 ${scale} ${TICKS_HEIGHT}`}
      preserveAspectRatio="none"
      style={{ width: `min(100%, ${scale * TICK_PITCH}px)`, height: TICKS_HEIGHT }}
      className="block"
    >
      <title>{severityWords(counts)}</title>
      {severityTicks(counts).map(({ severity, path }) => (
        <path
          key={severity}
          d={path}
          stroke="currentColor"
          strokeWidth={TICK_WIDTH}
          vectorEffect="non-scaling-stroke"
          className={TONE_STROKE[severityTone(severity)]}
        />
      ))}
    </svg>
  )
}
