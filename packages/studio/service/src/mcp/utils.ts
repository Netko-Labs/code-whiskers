import {
  clip,
  type LoopReview,
  type McpWaitInput,
  PR_REF_PATTERN,
} from '@code-whiskers/studio-domain'
import { isInstallationMember } from '../queries/github'
import { findRepositoryBySlug } from '../queries/memory'
import { howToFill, personMayAsk, whatIsUnread } from './gap'
import { redCi, whyShut } from './merge-reasons'
import { whatBarsIt } from './stack'
import type { AccessiblePr, MergeVerdict, PrRef, ToolResult, WorkerFailure } from './types'
import { RECHECK_IF_FIXED } from './values'

export function parsePrRef(value: string): PrRef | null {
  const match = PR_REF_PATTERN.exec(value)
  if (!match?.[1] || !match[2] || !match[3]) return null
  return {
    owner: match[1],
    repo: match[2],
    number: Number(match[3]),
    slug: `${match[1]}/${match[2]}`,
  }
}

export function nameOf(pr: PrRef): string {
  return `${pr.slug}#${pr.number}`
}

/** The key's holder must be in the installation that owns the repository. */
export async function accessibleRepository(userId: string, slug: string) {
  const repository = await findRepositoryBySlug(slug)
  if (!repository) return null
  return (await isInstallationMember(userId, repository.installationId)) ? repository : null
}

/**
 * An agent's clone goes on working under a name from before, so it does not know of another. A new
 * repository is reviewed from its first push, and known here once a console has synced.
 */
export const noAccessTo = (slug: string): string =>
  `No access to ${slug}: the key's owner is not in the installation that has it, it has another name on GitHub now, or it is new there and the console has not synced since (Settings → GitHub).`

/** Agents write names in any case; from here on they are spelled the way GitHub and whiskers do. */
export async function accessiblePr(
  userId: string,
  value: string,
): Promise<AccessiblePr | { error: string }> {
  const asked = parsePrRef(value)
  if (!asked) return { error: 'Write the pull request as owner/repo#number.' }
  const repository = await accessibleRepository(userId, asked.slug)
  if (!repository) return { error: noAccessTo(asked.slug) }
  const { id, owner, name } = repository
  return {
    ref: { owner, repo: name, number: asked.number, slug: `${owner}/${name}` },
    repositoryId: id,
  }
}

export function ok(value: unknown): ToolResult {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 1)
  return { content: [{ type: 'text', text }] }
}

export function fail(message: string): ToolResult {
  return { content: [{ type: 'text', text: message }], isError: true }
}

/** What whiskers could not answer: worth another try, or something to change first. */
export function failWith({ error, isPassing }: WorkerFailure): ToolResult {
  return fail(isPassing ? `${withoutStop(error)}. Try again in a minute.` : error)
}

export function textIn(body: unknown, key: string): string | null {
  const value = (body as Record<string, unknown> | null)?.[key]
  return typeof value === 'string' && value ? value : null
}

/** Agents send short shas, GitHub sends whole ones. */
export function isSameCommit(a: string, b: string): boolean {
  const [short = '', long = ''] = [a.toLowerCase(), b.toLowerCase()].sort(
    (x, y) => x.length - y.length,
  )
  return short.length > 0 && long.startsWith(short)
}

export function commitIn(words: string): string | undefined {
  return /\b[0-9a-f]{7,40}\b/i.exec(words)?.[0]
}

export function shortSha(sha: string): string {
  return sha.slice(0, 7)
}

/** Reasons come from providers and GitHub, with and without a full stop. */
export function withoutStop(text: string): string {
  return text.replace(/[\s.]+$/, '')
}

/**
 * A path is a glob, and also the name of a file or folder as spelled: `app/[slug]` is that folder
 * and all in it. The same as the reviewer's `memoryForFiles`.
 */
export function globMatches(patterns: string[], files: string[]): boolean {
  const scoped = patterns.filter((path) => path !== '**' && path !== '*')
  if (scoped.length === 0 || files.length === 0) return true
  const fromRoot = (path: string) => path.replace(/^(?:\.?\/)+|\/+$/g, '')
  const asked = files.map(fromRoot)
  return scoped.some((path) => {
    const name = fromRoot(path)
    const isWildcard = /\*[^/]*$/.test(name)
    const globs = [name, name.replace(/[[\]]/g, '\\$&'), name.replace(/[[\]{}]/g, '\\$&')]
      .flatMap((pattern) => (isWildcard ? [pattern] : [pattern, `${pattern}/**`]))
      .map((pattern) => new Bun.Glob(pattern))
    return asked.some((file) => globs.some((glob) => glob.match(file)))
  })
}

const CLAIM_CHARS = 160

const oneLine = (value: unknown): string =>
  typeof value === 'string' ? clip(value.split('\n')[0] ?? '', CLAIM_CHARS) : ''

function findingLine(finding: Record<string, unknown>, isBlocker: boolean): string {
  const where =
    typeof finding.line === 'number' ? `${finding.file}:${finding.line}` : String(finding.file)
  const said = (label: string, value: unknown) => (value ? `${label} ${oneLine(value)}` : '')
  return [
    where,
    finding.severity,
    oneLine(finding.title),
    isBlocker && said('done when', finding.done_when),
    said('still missing:', finding.still_missing),
    said('not checked again:', finding.not_checked),
    `id ${finding.id}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** What became of the blockers of earlier rounds, for whoever fixed or disputed them. */
function settledLine(review: LoopReview): string {
  const { fixed_since_last_round: fixed = [], withdrawn_since_last_round: withdrawn = [] } = review
  const parts = [
    fixed.length > 0 ? `${fixed.length} fixed (${fixed.join(', ')})` : '',
    withdrawn.length > 0 ? `${withdrawn.length} withdrawn (${withdrawn.join(', ')})` : '',
  ].filter(Boolean)
  return parts.length > 0 ? `Since the last round: ${parts.join(', ')}.` : ''
}

/** Blockers nobody could look at again read like ones that are still there. */
function uncheckedLine({ blockers }: LoopReview, advice: string): string {
  const count = blockers.filter((finding) => finding.not_checked).length
  if (count === 0) return ''
  const what = count === 1 ? '1 blocker' : `${count} blockers`
  return `${what} could not be checked again${advice}.`
}

/**
 * The review as a to-fix list: one header line (verdict, round, head, counts), what to know before
 * acting on it, then a line per blocker (`file:line · severity · claim · done when … · id`) and a
 * shorter one per suggestion.
 */
export function renderDigest(
  review: LoopReview,
  note: string | null = null,
  // An older worker does not say.
  mayAskAgain = review.verdict !== 'needs_human',
): string {
  const { blockers, suggestions, incomplete, bot_handle: handle } = review
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  const lines = [
    [
      review.verdict,
      `round ${review.round}`,
      shortSha(review.head),
      count(blockers.length, 'blocker'),
      count(suggestions.length, 'suggestion'),
    ].join(' · '),
  ]
  if (note) lines.push(`Note: ${note}`)
  // Once something came after this review, the note says what to do.
  const advise = (advice: string) => (note ? '' : advice)
  if (incomplete) {
    const fill = advise(`; ${howToFill(incomplete, mayAskAgain, handle)}`)
    lines.push(`Incomplete: ${whatIsUnread(incomplete)}${fill}.`)
  }
  lines.push(...(review.remarks ?? []))
  const recheck = advise(`: ${mayAskAgain ? RECHECK_IF_FIXED : personMayAsk(handle)}`)
  lines.push(...[uncheckedLine(review, recheck), settledLine(review)].filter(Boolean))
  if (blockers.length > 0) {
    lines.push('', 'Blockers:', ...blockers.map((f) => `- ${findingLine(f, true)}`))
  }
  if (suggestions.length > 0) {
    lines.push('', 'Suggestions:', ...suggestions.map((f) => `- ${findingLine(f, false)}`))
  }
  return lines.join('\n')
}

export function reviewAnswer(
  review: LoopReview,
  detail: McpWaitInput['detail'],
  note: string | null,
  mayAskAgain?: boolean,
): ToolResult {
  if (detail === 'digest') return ok(renderDigest(review, note, mayAskAgain))
  return ok(note ? { note, ...review } : review)
}

/**
 * Why merge_pr stops before GitHub, or null. Auto-merge may start before the review lands (GitHub
 * then waits for the required checks, and for no other), but never where agents may not merge, a
 * person must look or CI is already red, here or in a layer that goes in with it.
 */
export function mergeRefusal(verdict: MergeVerdict, isAuto: boolean): string | null {
  const { readiness } = verdict
  if (!verdict.isAgentMergeAllowed) return 'a person merges in this repository'
  if (verdict.mayMerge) return null
  if (!isAuto) return verdict.reason
  if (readiness?.verdict === 'needs_human') return 'the review handed this pull request to a person'
  if (readiness && !readiness.isOpen) return whyShut(readiness)
  return readiness?.ci === 'failing' ? redCi(readiness) : whatBarsIt(readiness?.stack)
}
