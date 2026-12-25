import type { FindingQuoteProps } from './lib'

/** The lines the reviewer built its finding on, word for word. */
export function FindingQuote({ finding: { evidence, line } }: FindingQuoteProps) {
  if (!evidence) return null
  return (
    <div className="flex gap-3 rounded-lg border border-rule-soft bg-surface-subtle px-3 py-2 font-mono text-xs leading-5">
      {line !== null && (
        <span className="shrink-0 select-none text-faint tabular-nums">{line}</span>
      )}
      <code className="wrap-anywhere min-w-0 whitespace-pre-wrap text-body">{evidence}</code>
    </div>
  )
}
