import type { CulpritParts } from './types'

const MIN_VISIBLE_PERCENT = 8

/** Percent of the tallest bar; any non-zero count stays visible, zero stays zero. */
export function barHeights(values: number[]): number[] {
  const peak = Math.max(0, ...values)
  if (peak === 0) return values.map(() => 0)
  return values.map((value) =>
    value <= 0 ? 0 : Math.max(MIN_VISIBLE_PERCENT, Math.round((value / peak) * 100)),
  )
}

/**
 * `file:function` with the folders apart, so a tight row can drop them first. SDKs name the file by
 * path, URL or `folder:file`; a function they could not name is `?` or missing.
 */
export function splitCulprit(culprit: string): CulpritParts {
  const text = culprit.replace(/:\??$/, '')
  const file = text === culprit ? text.slice(0, Math.max(0, text.lastIndexOf(':'))) : text
  const start = Math.max(file.lastIndexOf('/'), file.lastIndexOf(':')) + 1
  return { directory: text.slice(0, start), place: text.slice(start).replace(/^:/, '') }
}
