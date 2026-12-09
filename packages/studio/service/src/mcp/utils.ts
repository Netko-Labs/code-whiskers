import { type LoopReview, PR_REF_PATTERN } from '@code-whiskers/studio-domain'
import { isInstallationMember } from '../queries/github'
import { findRepositoryBySlug } from '../queries/memory'
import type { MergeVerdict, PrRef, ToolResult } from './types'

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

/** The key's holder must be in the installation that owns the repository. */
export async function accessibleRepository(userId: string, slug: string) {
  const repository = await findRepositoryBySlug(slug)
  if (!repository) return null
  return (await isInstallationMember(userId, repository.installationId)) ? repository : null
}

export function ok(value: unknown): ToolResult {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 1)
  return { content: [{ type: 'text', text }] }
}

export function fail(message: string): ToolResult {
  return { content: [{ type: 'text', text: message }], isError: true }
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
 * The review as a to-fix list: one header line (verdict, round, head, counts), then a line per
 * blocker (`file:line · severity · claim · done when … · id`) and a shorter one per suggestion.
 */
export function renderDigest(review: LoopReview): string {
  const { blockers, suggestions } = review
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  const lines = [
    [
      review.verdict,
      `round ${review.round}`,
      review.head.slice(0, 7),
      count(blockers.length, 'blocker'),
      count(suggestions.length, 'suggestion'),
    ].join(' · '),
  ]
  if (blockers.length > 0) {
    lines.push('', 'Blockers:', ...blockers.map((f) => `- ${findingLine(f, true)}`))
  }
  if (suggestions.length > 0) {
    lines.push('', 'Suggestions:', ...suggestions.map((f) => `- ${findingLine(f, false)}`))
  }
  return lines.join('\n')
}

/**
 * Why merge_pr stops before GitHub, or null. Auto-merge may start before the review lands (GitHub
 * then waits for the required check), but never where agents may not merge or a human must look.
 */
export function mergeRefusal(verdict: MergeVerdict, isAuto: boolean): string | null {
  if (!verdict.isAgentMergeAllowed) return 'a human merges in this repository'
  if (verdict.mayMerge) return null
  if (!isAuto) return verdict.reason
  if (verdict.readiness?.verdict === 'needs_human')
    return 'the review handed this pull request to a human'
  if (verdict.readiness && !verdict.readiness.isOpen) return 'the pull request is closed or a draft'
  return null
}
