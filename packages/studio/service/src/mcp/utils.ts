import { type LoopReview, type McpWaitInput, PR_REF_PATTERN } from '@code-whiskers/studio-domain'
import { isInstallationMember } from '../queries/github'
import { findRepositoryBySlug } from '../queries/memory'
import { redCi, whyShut } from './merge-reasons'
import type { AccessiblePr, MergeVerdict, PrRef, ToolResult, WorkerFailure } from './types'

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

/** Agents write names in any case; from here on they are spelled the way GitHub and whiskers do. */
export async function accessiblePr(
  userId: string,
  value: string,
): Promise<AccessiblePr | { error: string }> {
  const asked = parsePrRef(value)
  if (!asked) return { error: 'Write the pull request as owner/repo#number.' }
  const repository = await accessibleRepository(userId, asked.slug)
  if (!repository) {
    return {
      error: `No access to ${asked.slug}: the key's owner is not in the installation that has it.`,
    }
  }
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

export function shortSha(sha: string): string {
  return sha.slice(0, 7)
}

/** Reasons come from providers and GitHub, with and without a full stop. */
export function withoutStop(text: string): string {
  return text.replace(/[\s.]+$/, '')
}

export function globMatches(patterns: string[], files: string[]): boolean {
  const scoped = patterns.filter((path) => path !== '**' && path !== '*')
  if (scoped.length === 0 || files.length === 0) return true
  return scoped.some((path) => {
    const glob = new Bun.Glob(path)
    return files.some((file) => glob.match(file))
  })
}

const CLAIM_CHARS = 160

function oneLine(value: unknown): string {
  const text = typeof value === 'string' ? (value.split('\n')[0]?.trim() ?? '') : ''
  return text.length > CLAIM_CHARS ? `${text.slice(0, CLAIM_CHARS - 1)}…` : text
}

function findingLine(finding: Record<string, unknown>, isBlocker: boolean): string {
  const where =
    typeof finding.line === 'number' ? `${finding.file}:${finding.line}` : String(finding.file)
  const doneWhen = isBlocker && finding.done_when ? `done when ${oneLine(finding.done_when)}` : ''
  return [where, finding.severity, oneLine(finding.title), doneWhen, `id ${finding.id}`]
    .filter(Boolean)
    .join(' · ')
}

/**
 * The review as a to-fix list: one header line (verdict, round, head, counts), a note when there is
 * something to know before acting on it, then a line per blocker (`file:line · severity · claim ·
 * done when … · id`) and a shorter one per suggestion.
 */
export function renderDigest(review: LoopReview, note: string | null = null): string {
  const { blockers, suggestions } = review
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
): ToolResult {
  if (detail === 'digest') return ok(renderDigest(review, note))
  return ok(note ? { note, ...review } : review)
}

/**
 * Why merge_pr stops before GitHub, or null. Auto-merge may start before the review lands (GitHub
 * then waits for the required checks, and for no other), but never where agents may not merge, a
 * human must look or CI is already red.
 */
export function mergeRefusal(verdict: MergeVerdict, isAuto: boolean): string | null {
  const { readiness } = verdict
  if (!verdict.isAgentMergeAllowed) return 'a human merges in this repository'
  if (verdict.mayMerge) return null
  if (!isAuto) return verdict.reason
  if (readiness?.verdict === 'needs_human') return 'the review handed this pull request to a human'
  if (readiness && !readiness.isOpen) return whyShut(readiness)
  return readiness?.ci === 'failing' ? redCi(readiness) : null
}
