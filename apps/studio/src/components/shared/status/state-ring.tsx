import { cn } from '@code-whiskers/ui/lib/utils'
import { RING_SIZE, RING_STROKE, ringArc, type StateRingProps, TONE_STROKE } from './lib'

/** The ensō as a status: its shape is the state, its color only how loud it is. */
export function StateRing({
  state,
  tone = 'neutral',
  value = 0,
  isNew = false,
  size = 'md',
  label,
  className,
}: StateRingProps) {
  const arc = ringArc(state, value)

  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={RING_STROKE[size]}
      strokeLinecap={arc.cap}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('shrink-0', RING_SIZE[size], TONE_STROKE[tone], className)}
    >
      {arc.hasTrack && <circle cx={8} cy={8} r={6} className="opacity-25" />}
      {arc.dash !== null && (
        <g className={arc.isTurning ? 'origin-center animate-ring' : undefined}>
          <circle
            cx={8}
            cy={8}
            r={6}
            pathLength={100}
            strokeDasharray={arc.dash}
            transform={`rotate(${arc.turn} 8 8)`}
          />
        </g>
      )}
      {state === 'closed' && <path d="M5.6 8.3 7.3 10l3.2-3.7" strokeLinejoin="round" />}
      {isNew && state !== 'closed' && (
        <circle cx={8} cy={8} r={2.25} fill="currentColor" stroke="none" />
      )}
    </svg>
  )
}
