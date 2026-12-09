import type { ReviewContract } from '@code-whiskers/whiskers-domain'
import type { CheckOutput } from '../github'
import { renderContractText, renderLoopLine } from '../render'
import type { CheckCompletion } from '../types'
import { DOCS_ONLY_TITLE } from './constants'

/** A pattern without a slash matches the file's name in any folder (`*.md`), as in .gitignore. */
export function isDocsPath(file: string, patterns: readonly string[]): boolean {
  const name = file.slice(file.lastIndexOf('/') + 1)
  return patterns.some((pattern) => {
    const glob = new Bun.Glob(pattern)
    return pattern.includes('/') ? glob.match(file) : glob.match(name)
  })
}

/** Every changed file is docs. No files, or no patterns, is never docs-only. */
export function isDocsOnly(files: readonly string[], patterns: readonly string[]): boolean {
  if (files.length === 0 || patterns.length === 0) return false
  return files.every((file) => isDocsPath(file, patterns))
}

/**
 * The check a docs-only push gets: the last round's verdict carried over, unreviewed. Green only
 * when that round was mergeable — a docs push must never turn open blockers into a green check.
 */
export function docsOnlyCompletion(contract: ReviewContract, fromSha: string): CheckCompletion {
  const isGreen = contract.verdict === 'mergeable'
  const open = contract.blockers.length
  const title = isGreen
    ? DOCS_ONLY_TITLE
    : `${DOCS_ONLY_TITLE} · ${open} ${open === 1 ? 'blocker' : 'blockers'} from round ${contract.round} still open`
  const output: CheckOutput = {
    title,
    summary: `Every file changed since ${fromSha.slice(0, 7)}, the last reviewed commit, is docs, so no model read this push. The last round still stands.\n\n${renderLoopLine(contract)}`,
    text: renderContractText(contract),
    annotations: [],
  }
  return { conclusion: isGreen ? 'success' : 'failure', output }
}
