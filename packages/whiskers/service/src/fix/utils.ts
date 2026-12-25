import type { LlmFix } from '@code-whiskers/whiskers-domain'
import { inert, splitHidden } from '../review'
import { callBot } from '../shared/bot'
import { PROTECTED_PATH_PATTERNS, REQUEST_BODY_LIMIT } from './constants'

/** True for paths that never get a one-click suggestion (CI entrypoints, manifests, lockfiles). */
export function isProtectedPath(path: string): boolean {
  return PROTECTED_PATH_PATTERNS.some((pattern) => pattern.test(path))
}

/** Comment bodies feed LLM prompts; bound them so one paste can't blow the context. */
export function clampBody(body: string): string {
  return body.slice(0, REQUEST_BODY_LIMIT)
}

/** Longer than the fences inside: in Markdown the first of them would end the block, half its lines in. */
function fenceFor(code: string): string {
  const inside = code.match(/`{3,}/g) ?? []
  return '`'.repeat(Math.max(3, ...inside.map((ticks) => ticks.length + 1)))
}

/** Explanation plus the code, which GitHub offers to commit only where it was written for its lines. */
export function buildFixReply(fix: LlmFix, isCommittable: boolean): string {
  const explanation = inert(splitHidden(fix.explanation).said)
  if (!fix.suggestion) return explanation
  const code = fix.suggestion.replace(/(?<!\n)\n+$/, '')
  const fence = fenceFor(code)
  return `${explanation}\n\n${fence}${isCommittable ? 'suggestion' : ''}\n${code}\n${fence}`
}

export const nothingToFix = (): string =>
  `No finding is open on this pull request. Say what to change after \`${callBot('fix')}\`, or reply with that on a review comment.`
