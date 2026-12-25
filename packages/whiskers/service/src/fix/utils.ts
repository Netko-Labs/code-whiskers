import type { LlmFix } from '@code-whiskers/whiskers-domain'
import { splitHidden } from '../review'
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

/** Explanation plus, when the fix carries one, a committable ```suggestion block. */
export function buildFixReply(fix: LlmFix): string {
  const explanation = splitHidden(fix.explanation).said
  if (!fix.suggestion) return explanation
  return `${explanation}\n\n\`\`\`suggestion\n${fix.suggestion.replace(/\n+$/, '')}\n\`\`\``
}

export const nothingToFix = (): string =>
  `No finding is open on this pull request. Say what to change after \`${callBot('fix')}\`, or reply with that on a review comment.`
