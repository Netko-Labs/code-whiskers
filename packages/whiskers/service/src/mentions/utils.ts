import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { inert, type PrRef, splitHidden, type ThreadRoot } from '../review'
import { NO_ANSWER, NO_ANSWER_REASONS } from './constants'

/** A refusal still arrives as a finished call, sometimes half a sentence in: never post that part. */
export function answerFrom(text: string, finishReason: string): string {
  const answer = inert(splitHidden(text).said.trim())
  return answer && !NO_ANSWER_REASONS.has(finishReason) ? answer : NO_ANSWER
}

/** Cut after a whole word, with a sign that there is more. */
export function shorten(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${cut.slice(0, lastSpace > max / 2 ? lastSpace : undefined).trimEnd()}…`
}

/** Where a person changes what was remembered, or takes it back. */
export const memoryLink = (): string =>
  `[Memory](${new URL('/console/memory', whiskersEnvConfig.app.webBaseUrl)})`

/** Where somebody said it, for whoever reads the note it became to go back to. */
export function whereSaid({ owner, repo, prNumber }: PrRef, thread: ThreadRoot | null): string {
  const pull = `https://github.com/${owner}/${repo}/pull/${prNumber}`
  return thread ? `${pull}#discussion_r${thread.id}` : pull
}
