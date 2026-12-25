import type { ReviewContract } from '@code-whiskers/whiskers-domain'
import type { CheckOutput } from '../github'
import { isListed } from '../path-patterns'
import { renderContractText, renderLoopLine } from '../render'
import type { CheckCompletion } from '../types'
import { DOCS_ONLY_TITLE } from './constants'

/** Docs are what the repository lists as such; what no pattern matches is none. */
export const isDocsPath = (file: string, patterns: readonly string[]): boolean =>
  isListed(file, patterns) === true

/** Every changed file is docs. No files, or no patterns, is never docs-only. */
export function isDocsOnly(files: readonly string[], patterns: readonly string[]): boolean {
  if (files.length === 0 || patterns.length === 0) return false
  return files.every((file) => isDocsPath(file, patterns))
}

/** What the last read round said, marked as not read again: once, however many docs pushes follow. */
export function docsOnlySummary(said: string | null): string {
  const mark = `${DOCS_ONLY_TITLE}.`
  return said?.startsWith(mark) ? said : `${mark} ${said ?? ''}`.trim()
}

/**
 * The check a docs-only push gets: the last round's verdict carried over, unreviewed. Green only when
 * that was mergeable: nothing may turn green for changing docs.
 */
export function docsOnlyCompletion(contract: ReviewContract, fromSha: string): CheckCompletion {
  const output: CheckOutput = {
    title: DOCS_ONLY_TITLE,
    summary: `Every file changed since ${fromSha.slice(0, 7)}, the last reviewed commit, is docs, so no model read this push. The last round stands, with what people decided since.\n\n${renderLoopLine(contract)}`,
    text: renderContractText(contract),
    annotations: [],
  }
  return { conclusion: contract.verdict === 'mergeable' ? 'success' : 'failure', output }
}
