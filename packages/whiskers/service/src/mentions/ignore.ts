import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { FixTarget } from '../fix'
import {
  applyDecision,
  DISMISSED_MARKER,
  fetchThreadRoot,
  findingTitleOf,
  type PrRef,
  postPrComment,
  replyToReviewComment,
  resolveThreadForComment,
  UNRECORDED_MARKER,
  whatIsLeft,
} from '../review'
import { postToStudio } from '../review/studio-client'
import { isBotLogin } from '../shared/bot'
import { IGNORE_OUTSIDE_THREAD, NOT_RECORDED } from './constants'

const MAX_NOTE_CHARS = 500
const MAX_MEMORY_CHARS = 600

/**
 * `@code-whiskers ignore` on one of the reviewer's own threads: studio records the dismissal (so
 * no PR on this repo raises it again) and remembers it as a don't-flag note on that file, which a
 * human can widen or undo in the console. The thread is resolved and the reply says so.
 */
export async function ignoreFinding(
  ref: PrRef,
  target: FixTarget,
  reason: string,
  marker = '',
  isSilent = false,
) {
  if (target.commentId === null || !target.path) {
    await postPrComment(ref, IGNORE_OUTSIDE_THREAD)
    return
  }
  const root = await fetchThreadRoot(ref, target.commentId)
  const isOwnThread = isBotLogin(root.author, whiskersEnvConfig.github.botHandle)
  const title = isOwnThread ? findingTitleOf(root.body) : null
  if (!title) {
    await replyToReviewComment(ref, root.id, IGNORE_OUTSIDE_THREAD)
    return
  }

  const repo = `${ref.owner}/${ref.repo}`
  const note = `ignored on GitHub by @${target.author}${reason ? `: ${reason}` : ''}`
  const isRecorded = await postToStudio('findings/dismiss', {
    repo,
    file: root.path,
    title,
    note: note.slice(0, MAX_NOTE_CHARS),
  })
  await postToStudio('memory', {
    repo,
    kind: 'dont_flag',
    body: (reason ? `${title} — ${reason}` : title).slice(0, MAX_MEMORY_CHARS),
    paths: [root.path],
    source: 'review',
    sourceUrl: `https://github.com/${repo}/pull/${ref.prNumber}`,
    actor: target.author,
  })
  // Said before the thread closes: one closed without a word reads as recorded in the console.
  if (!isRecorded) {
    await replyToReviewComment(ref, root.id, `${NOT_RECORDED}\n\n${UNRECORDED_MARKER}${marker}`)
  }
  const isResolved = await resolveThreadForComment(ref, root.id)
    .then(() => true)
    .catch(() => false)
  const left = whatIsLeft(await applyDecision(ref))
  // A 👎 needs no answer — every reply lands on the PR as one more "commented" review — unless
  // something failed and the thread would otherwise sit open with no word on why.
  if (!isRecorded || (isSilent && isResolved)) return
  const said = `Dismissed — not raised again on \`${repo}\`.`
  await replyToReviewComment(
    ref,
    root.id,
    `${[said, left].filter(Boolean).join(' ')}\n\n${DISMISSED_MARKER}${marker}`,
  )
}
