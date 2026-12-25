import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { readMention, runMention } from '../../src/mentions'
import { type PrRef, type ThreadRoot, threadRootOf } from '../../src/review'
import type { ThreadNode } from '../../src/review/threads'
import { restComments, sayOn } from './threads'

const called = (words: string) => `@${whiskersEnvConfig.github.botHandle} ${words}`
const ANA = { login: 'ana', association: 'OWNER' }

/** What GitHub knows of a thread by its first comment. */
export function rootOf(node: ThreadNode): ThreadRoot {
  const [first] = restComments(node)
  if (!first) throw new Error('a thread without a comment')
  return threadRootOf(first)
}

/** Somebody types `@code-whiskers …` as a reply on a thread, and the webhook takes it from there. */
export async function typeOnThread(ref: PrRef, node: ThreadNode, words: string, by = ANA) {
  sayOn(node, { by: by.login, association: by.association, body: called(words) })
  await runTyped(ref, node, by)
}

/** The same for the last comment that is on the thread already, as when it opened it. */
export async function runTyped(ref: PrRef, node: ThreadNode, by = ANA) {
  const comment = restComments(node).at(-1)
  if (!comment) throw new Error('a thread without a comment')
  const request = await readMention(ref, { by, body: comment.body, comment })
  if (!request) return
  await runMention(ref, request, { commentId: comment.id, isReviewComment: true })
}

/** Somebody types it in the pull request's conversation. */
export async function typeInConversation(ref: PrRef, words: string, commentId = 501) {
  const request = await readMention(ref, { by: ANA, body: called(words), comment: null })
  if (!request) throw new Error('an owner was refused')
  await runMention(ref, request, { commentId, isReviewComment: false })
}
