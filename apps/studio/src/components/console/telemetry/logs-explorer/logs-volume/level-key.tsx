import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger } from '@/components/shared/stats'
import { bandsOf, LEVEL_BANDS, toggledBand } from '../../shared/telemetry-levels'
import type { LevelKeyProps } from './lib'

/** The chart's key is the level filter: each one says how many lines it holds and switches them. */
export function LevelKey({ levels, totals, onChange }: LevelKeyProps) {
  const { bands } = bandsOf(levels)

  return (
    <div
      role="group"
      aria-label="Levels"
      className="flex gap-x-3 max-md:w-full max-md:flex-wrap md:flex-col"
    >
      {LEVEL_BANDS.map((band) => {
        const isOn = bands.includes(band.key)
        const isOff = bands.length > 0 && !isOn
        return (
          <button
            key={band.key}
            type="button"
            aria-pressed={isOn}
            onClick={() => onChange(toggledBand(levels, band.key))}
            className={cn(
              'focus-ring group/level flex h-control-xs pointer-coarse:h-10 items-center gap-2 rounded-sm text-2xs transition-colors',
              isOff ? 'text-muted-foreground' : 'text-foreground',
            )}
          >
            <span
              aria-hidden
              className={cn('size-2 rounded-[2px]', band.fill, isOff && 'opacity-40')}
            />
            <span className="underline-offset-4 group-hover/level:underline">{band.label}</span>
            {totals && (
              <span className="font-mono tabular-nums md:ml-auto">
                {formatInteger(totals[band.key])}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
