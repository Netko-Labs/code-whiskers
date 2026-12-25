import type { CulpritParts } from './types'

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
