/** 1-indexed numbered window around [start, end] a model can anchor its answer to. */
export function numberedExcerpt(source: string, start: number, end: number, context = 30): string {
  const lines = source.split('\n')
  const from = Math.max(1, start - context)
  const to = Math.min(lines.length, end + context)
  return lines
    .slice(from - 1, to)
    .map((line, i) => `${from + i}: ${line}`)
    .join('\n')
}
