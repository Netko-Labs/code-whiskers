import type { SpanProps, SpansProps } from './lib'

function Span({ span }: SpanProps) {
  switch (span.kind) {
    case 'text':
      return span.text
    case 'code':
      return (
        <code className="rounded-sm bg-surface-selected px-1 py-px font-mono text-[0.92em]">
          {span.text}
        </code>
      )
    case 'strong':
      return (
        <strong className="font-semibold text-foreground">
          <ProseSpans spans={span.spans} />
        </strong>
      )
    case 'emphasis':
      return (
        <em>
          <ProseSpans spans={span.spans} />
        </em>
      )
    case 'struck':
      return (
        <s>
          <ProseSpans spans={span.spans} />
        </s>
      )
    case 'link':
      return (
        <a
          href={span.href}
          target="_blank"
          rel="noreferrer"
          className="focus-ring rounded-sm text-foreground underline decoration-rule-strong underline-offset-4 transition-colors hover:decoration-foreground"
        >
          <ProseSpans spans={span.spans} />
        </a>
      )
  }
}

/** Words a model or a stranger wrote: they can point somewhere, they cannot load anything. */
export function ProseSpans({ spans }: SpansProps) {
  return spans.map((span, index) => <Span key={index} span={span} />)
}
