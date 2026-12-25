import type { PriorClaim } from '../types'
import {
  CROSS_FILE_SHARED_DIRS,
  CROSS_FILE_TITLE,
  LINE_WINDOW,
  NEARBY_TITLE,
  SAME_TITLE,
  STOPWORDS,
} from './constants'

/** `matches`, `matched` and `matching` are one word to a reader. */
function stem(word: string): string {
  const base = word.replace(/['’]s$/, '')
  if (base.length > 5 && base.endsWith('ing')) return base.slice(0, -3)
  if (base.length > 4 && (base.endsWith('ed') || base.endsWith('es'))) return base.slice(0, -2)
  if (base.length > 4 && base.endsWith('s')) return base.slice(0, -1)
  return base
}

function titleWords(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[`'"()[\]{}.,:;!?]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOPWORDS.has(word))
      .map(stem),
  )
}

/**
 * One feature: both files in the same folder, or the deeper one inside the shallower one's folder
 * (at most two levels down) and named after it — `todos-example.tsx` and
 * `lib/hooks/use-todos-example.ts` are, `components/todos-example.tsx` and
 * `components/chat/chat-example.tsx` are not.
 */
function isSameFeature(a: string, b: string): boolean {
  const shared = sharedDirectories(a, b)
  if (shared < CROSS_FILE_SHARED_DIRS) return false
  const [shallow, deep] = a.split('/').length <= b.split('/').length ? [a, b] : [b, a]
  const shallowDirs = shallow.split('/').length - 1
  if (shared !== shallowDirs) return false
  const deepDirs = deep.split('/').length - 1
  if (deepDirs === shallowDirs) return true
  const stem = (shallow.split('/').pop() ?? '').replace(/\.[^.]+$/, '')
  const rest = deep.split('/').slice(shared).join('/')
  return deepDirs - shallowDirs <= 2 && stem.length > 2 && rest.includes(stem)
}

function sharedDirectories(a: string, b: string): number {
  let depth = 0
  for (let at = 0; at < a.length && a[at] === b[at]; at += 1) if (a[at] === '/') depth += 1
  return depth
}

export function titleSimilarity(a: string, b: string): number {
  const left = titleWords(a)
  const right = titleWords(b)
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const word of left) if (right.has(word)) shared += 1
  return shared / (left.size + right.size - shared)
}

/** Both on lines, and those a few apart at most; whether it is the same file is not asked. */
export function isNearby(one: PriorClaim, other: PriorClaim): boolean {
  return one.line !== null && other.line !== null && Math.abs(one.line - other.line) <= LINE_WINDOW
}

export function isSameFinding(finding: PriorClaim, prior: PriorClaim): boolean {
  const isSameFile = finding.file === prior.file
  // Files first: every dismissal of a repository is compared with every finding of a review.
  if (!isSameFile && !isSameFeature(finding.file, prior.file)) return false
  const score = titleSimilarity(finding.title, prior.title)
  if (!isSameFile) return score >= CROSS_FILE_TITLE
  if (score >= SAME_TITLE) return true
  return isNearby(finding, prior) && score >= NEARBY_TITLE
}

/** The claim worded most like this finding, among those that are the same one. */
export function closestTo<T>(
  finding: PriorClaim,
  candidates: readonly T[],
  claimOf: (candidate: T) => PriorClaim,
): T | undefined {
  const scored = candidates
    .map((candidate) => ({ candidate, claim: claimOf(candidate) }))
    .filter(({ claim }) => isSameFinding(finding, claim))
    .map(({ candidate, claim }) => ({
      candidate,
      isSameFile: claim.file === finding.file,
      score: titleSimilarity(finding.title, claim.title),
    }))
    .sort((a, b) => Number(b.isSameFile) - Number(a.isSameFile) || b.score - a.score)
  return scored[0]?.candidate
}
