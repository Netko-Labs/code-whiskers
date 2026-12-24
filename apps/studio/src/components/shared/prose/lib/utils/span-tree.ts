import type { ProseSpan, SpanFrame } from '../types'

/** Nobody nests deeper on purpose, and a page of brackets must not become a tree of them. */
const MAX_OPEN = 8

const KINDS = new Map<string, 'emphasis' | 'strong' | 'struck'>([
  ['*', 'emphasis'],
  ['_', 'emphasis'],
  ['**', 'strong'],
  ['~~', 'struck'],
])

/** A link inside a link's words is not a thing in HTML, so only its words stay. */
function withoutLinks(spans: ProseSpan[]): ProseSpan[] {
  return spans.flatMap((span): ProseSpan[] => {
    if (span.kind === 'link') return withoutLinks(span.spans)
    return 'spans' in span ? [{ ...span, spans: withoutLinks(span.spans) }] : [span]
  })
}

/** Marks as they open and close. A mark nobody closed ends as the characters it was. */
export function createSpanTree() {
  const root: ProseSpan[] = []
  const frames: SpanFrame[] = []

  const add = (span: ProseSpan, into = frames.at(-1)?.spans ?? root) => {
    const last = into.at(-1)
    if (span.kind === 'text' && last?.kind === 'text') last.text += span.text
    else into.push(span)
  }
  const text = (value: string, into?: ProseSpan[]) => {
    if (value) add({ kind: 'text', text: value }, into)
  }
  const unwind = (depth: number, into: ProseSpan[]) => {
    for (const { mark, spans } of frames.splice(depth)) {
      text(mark, into)
      for (const span of spans) add(span, into)
    }
  }
  const closeLast = (isMatch: (mark: string) => boolean): SpanFrame | undefined => {
    const depth = frames.map(({ mark }) => isMatch(mark)).lastIndexOf(true)
    const frame = frames[depth]
    if (!frame) return undefined
    unwind(depth + 1, frame.spans)
    frames.pop()
    return frame
  }

  return {
    add,
    text,
    open: (mark: string) => {
      if (frames.length < MAX_OPEN) frames.push({ mark, spans: [] })
      else text(mark)
    },
    /** Closes what a run of marks closes, innermost first, and returns the characters left over. */
    close: (run: string) => {
      let left = run
      while (left) {
        const frame =
          closeLast((mark) => mark === left) ?? closeLast((mark) => left.startsWith(mark))
        const kind = frame && KINDS.get(frame.mark)
        if (!frame || !kind) break
        add({ kind, spans: frame.spans })
        left = left.slice(frame.mark.length)
      }
      return left
    },
    /** The words between the last open bracket and here. */
    closeLabel: () => {
      const frame = closeLast((mark) => mark.endsWith('['))
      return frame && { isImage: frame.mark === '![', spans: withoutLinks(frame.spans) }
    },
    end: () => {
      unwind(0, root)
      return root
    },
  }
}
