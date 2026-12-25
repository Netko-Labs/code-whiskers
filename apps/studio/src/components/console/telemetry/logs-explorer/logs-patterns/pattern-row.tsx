import { cn } from '@code-whiskers/ui/lib/utils'
import { formatInteger, nounFor, Sparkline } from '@/components/shared/stats'
import type { Tone } from '@/components/shared/status'
import { formatAge } from '@/shared/format-date'
import { PLACEHOLDER_WORDS, patternParts } from '../../shared/log-pattern'
import { type LevelBand, levelBandOf, levelInk } from '../../shared/telemetry-levels'
import { formatStamp } from '../../shared/telemetry-time'
import { isPickingText } from '../../shared/text-selection'
import { loudestLevel, PATTERN_GRID, type PatternRowProps } from './lib'
import { PatternRowDetail } from './pattern-row-detail'

const BARS: Record<LevelBand, Tone> = {
  error: 'error',
  warn: 'warning',
  info: 'info',
  debug: 'info',
}

/** One shape of line: how many, when, whose; the parts that vary are dimmed. */
export function PatternRow({ pattern, isOpen, onToggle, explorer }: PatternRowProps) {
  const level = loudestLevel(pattern.samples)

  return (
    <div role="listitem" className={cn(isOpen && 'bg-surface-subtle')}>
      <button
        type="button"
        data-slot="data-row"
        aria-expanded={isOpen}
        onClick={(event) => {
          if (!isPickingText(event)) onToggle(pattern.hash)
        }}
        className={cn(
          'focus-ring-inset min-h-row w-full select-text py-1.5 text-left font-mono text-muted-foreground text-xs leading-[18px] transition-colors duration-fast hover:bg-surface-hover',
          PATTERN_GRID,
          '@max-2xl/list:flex @max-2xl/list:flex-wrap @max-2xl/list:gap-x-2.5 @max-2xl/list:gap-y-1 @max-2xl/list:py-2',
        )}
      >
        <span className="text-right text-foreground tabular-nums">
          {formatInteger(pattern.count)}
          <span className="sr-only"> {nounFor(pattern.count, 'line')}</span>
        </span>
        <Sparkline
          values={pattern.hourly}
          variant="bars"
          width={96}
          height={18}
          tone={BARS[levelBandOf(level)]}
          className="@max-2xl/list:order-4 @max-2xl/list:ml-auto"
        />
        <span className="min-w-0 truncate @max-2xl/list:order-3 @max-2xl/list:max-w-max @max-2xl/list:grow @max-2xl/list:basis-10">
          {pattern.service}
        </span>
        <span className={cn('@max-2xl/list:order-2', levelInk(level))}>{level.toLowerCase()}</span>
        <span
          className={cn(
            'min-w-0 text-foreground @max-2xl/list:order-6 @max-2xl/list:basis-full',
            isOpen
              ? 'break-words'
              : 'truncate @max-2xl/list:line-clamp-2 @max-2xl/list:whitespace-normal @max-2xl/list:break-words',
          )}
        >
          {patternParts(pattern.pattern).map((part, index) => (
            <span
              key={index}
              title={PLACEHOLDER_WORDS.get(part.text)}
              className={cn(part.isVariable && 'text-muted-foreground')}
            >
              {part.text}
            </span>
          ))}
        </span>
        <time
          dateTime={pattern.lastSeen.toISOString()}
          title={`Last seen ${formatStamp(pattern.lastSeen)}`}
          className="text-right tabular-nums @max-2xl/list:order-5 @max-2xl/list:w-7"
        >
          {formatAge(pattern.lastSeen)}
        </time>
      </button>
      {isOpen && <PatternRowDetail pattern={pattern} explorer={explorer} />}
    </div>
  )
}
