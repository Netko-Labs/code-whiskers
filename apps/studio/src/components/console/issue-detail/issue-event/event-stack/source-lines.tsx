import { cn } from '@code-whiskers/ui/lib/utils'
import type { SourceLinesProps } from '../../lib'

/** Code may be wider than the pane: only its own box scrolls. */
export function SourceLines({ lines }: SourceLinesProps) {
  return (
    <div
      role="group"
      aria-label="Source lines"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll container needs focus to scroll
      tabIndex={0}
      className="focus-ring-inset animate-enter overflow-x-auto pb-2.5"
    >
      <div className="w-max min-w-full">
        {lines.map(({ number, text, isHit }, index) => (
          <div
            key={index}
            className={cn(
              'flex border-l-2 pr-4',
              isHit
                ? 'border-severity-error bg-severity-error/10 text-foreground'
                : 'border-transparent text-muted-foreground',
            )}
          >
            <span
              aria-hidden
              className="w-13 shrink-0 select-none pr-4 text-right text-muted-foreground tabular-nums"
            >
              {number}
            </span>
            <code className="whitespace-pre font-mono [tab-size:2]">{text || ' '}</code>
          </div>
        ))}
      </div>
    </div>
  )
}
