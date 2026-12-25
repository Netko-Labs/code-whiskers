import type { ReviewContract } from '@code-whiskers/whiskers-domain'
import type { CheckOutput } from '../github'
import { renderContractText, renderLoopLine } from '../render'
import type { CheckCompletion } from '../types'
import { DOCS_ONLY_TITLE } from './constants'

/** A glob that begins with `!` is every other file, so here one is only a letter of the name. */
function matches(file: string, pattern: string): boolean {
  const path = pattern.replace(/^\//, '').replace(/\/$/, '/**').replace(/^!/, '\\!')
  return new Bun.Glob(path).match(
    pattern.includes('/') ? file : file.slice(file.lastIndexOf('/') + 1),
  )
}

/**
 * As in .gitignore: without a slash a pattern is a file's name in any folder (`*.md`), with one it
 * counts from the root, `/docs/**` like `docs/**`, and `docs/` is everything in that folder. The
 * last one that matches decides, and `!` in front takes the file out again.
 */
export function isDocsPath(file: string, patterns: readonly string[]): boolean {
  const decisive = patterns.findLast((pattern) => matches(file, pattern.replace(/^!/, '')))
  return decisive !== undefined && !decisive.startsWith('!')
}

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
 * The check a docs-only push gets: the last round's verdict carried over, unreviewed. Green only
 * when nothing of that round blocks: a docs push must never turn open blockers into a green check.
 */
export function docsOnlyCompletion(contract: ReviewContract, fromSha: string): CheckCompletion {
  const isGreen = contract.verdict === 'mergeable'
  const open = contract.blockers.length
  const title = isGreen
    ? DOCS_ONLY_TITLE
    : `${DOCS_ONLY_TITLE} · ${open} ${open === 1 ? 'blocker' : 'blockers'} from round ${contract.round} still open`
  const output: CheckOutput = {
    title,
    summary: `Every file changed since ${fromSha.slice(0, 7)}, the last reviewed commit, is docs, so no model read this push. The last round stands, with what people decided since.\n\n${renderLoopLine(contract)}`,
    text: renderContractText(contract),
    annotations: [],
  }
  return { conclusion: isGreen ? 'success' : 'failure', output }
}
