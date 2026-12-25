import { cn } from '@code-whiskers/ui/lib/utils'
import { useId } from 'react'
import {
  BRUSH_RING,
  type EnsoGaugeProps,
  GAUGE_RADIUS,
  GAUGE_START,
  GAUGE_WEIGHT,
  gaugeDash,
  TONE_STROKE,
} from './lib'

/** One brush stroke that closes as the work gets done; its only words are in the middle. */
export function EnsoGauge({
  value,
  tone = 'neutral',
  size = 64,
  label,
  children,
  className,
}: EnsoGaugeProps) {
  const mask = useId()

  return (
    <span
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        className={cn('absolute inset-0 size-full', TONE_STROKE[tone])}
      >
        <mask id={mask} maskUnits="userSpaceOnUse">
          <circle
            cx={50}
            cy={50}
            r={GAUGE_RADIUS}
            fill="none"
            stroke="white"
            strokeWidth={GAUGE_WEIGHT * 2}
            pathLength={100}
            strokeDasharray={gaugeDash(value)}
            transform={`rotate(${GAUGE_START} 50 50)`}
            className="transition-[stroke-dasharray] duration-slow ease-out-quart"
          />
        </mask>
        {/* With no arc to stand back from yet, the track alone has to show the color. */}
        <path
          d={BRUSH_RING}
          fill="currentColor"
          className={cn(
            'transition-opacity duration-slow',
            value > 0 ? 'opacity-25' : 'opacity-50',
          )}
        />
        <path d={BRUSH_RING} fill="currentColor" mask={`url(#${mask})`} />
      </svg>
      <span className="relative font-medium font-mono text-foreground text-xs tabular-nums">
        {children}
      </span>
    </span>
  )
}
