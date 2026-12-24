import { cn } from '@code-whiskers/ui/lib/utils'
import { hangingIndent, type SpanFailuresProps } from './lib'

/** What went wrong in the span's own words, then where, in its own dark pane. */
export function SpanFailures({ failures, isBrief = false }: SpanFailuresProps) {
  if (failures.length === 0) return null

  return (
    <div className="flex min-w-0 flex-col gap-2 border-severity-error border-l-2 pl-3">
      {failures.map(({ type, message, frames }, index) => (
        <div key={index} className="flex min-w-0 flex-col gap-2">
          <p className={cn('m-0 min-w-0 break-words text-ui', isBrief && 'line-clamp-4')}>
            {type && (
              <span className="font-medium text-severity-error-ink">
                {message ? `${type}: ` : type}
              </span>
            )}
            {message ?? (!type && 'It failed, and the exporter did not say why.')}
          </p>
          {frames && !isBrief && (
            <pre
              // Scrollable, so it has to be reachable without a pointer.
              // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll container needs focus to scroll
              tabIndex={0}
              className="dark focus-ring m-0 max-h-56 overflow-y-auto rounded-md bg-background px-3 py-2 font-mono text-[11px] text-body leading-4"
            >
              {frames.map((frame, at) => (
                <span
                  key={at}
                  style={hangingIndent(frame)}
                  className="block whitespace-pre-wrap break-words"
                >
                  {frame}
                </span>
              ))}
            </pre>
          )}
        </div>
      ))}
    </div>
  )
}
