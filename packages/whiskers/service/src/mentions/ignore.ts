import {
  applyDecision,
  type BotRequest,
  DISMISSED_MARKER,
  type PrRef,
  replyWhereAsked,
  resolveThreadForComment,
  UNRECORDED_MARKER,
  whatIsLeft,
} from '../review'
import { postToStudio } from '../review/studio-client'
import { IGNORE_OUTSIDE_THREAD, NOT_RECORDED } from './constants'
import type { Dismissal } from './types'

const MAX_NOTE_CHARS = 500
const MAX_MEMORY_CHARS = 600

/**
 * Has studio record that a finding is dismissed (so no PR on this repo raises it again) and
 * remember it as a don't-flag note on that file, which a human can widen or undo in the console,
 * then closes its thread. The verdict stands until `countDismissals`.
 */
export async function dismissFinding(
  ref: PrRef,
  request: BotRequest,
  reason: string,
  marker = '',
): Promise<Dismissal | undefined> {
  const { author, thread } = request
  if (!thread?.finding) {
    await replyWhereAsked(ref, request, IGNORE_OUTSIDE_THREAD)
    return undefined
  }
  const { finding: title, path } = thread

  const repo = `${ref.owner}/${ref.repo}`
  const note = `ignored on GitHub by @${author}${reason ? `: ${reason}` : ''}`
  const isRecorded = await postToStudio('findings/dismiss', {
    repo,
    file: path,
    title,
    note: note.slice(0, MAX_NOTE_CHARS),
  })
  await postToStudio('memory', {
    repo,
    kind: 'dont_flag',
    body: (reason ? `${title} — ${reason}` : title).slice(0, MAX_MEMORY_CHARS),
    paths: [path],
    source: 'review',
    sourceUrl: `https://github.com/${repo}/pull/${ref.prNumber}`,
    actor: author,
  })
  // Said before the thread closes: one closed without a word reads as recorded in the console.
  if (!isRecorded) {
    await replyWhereAsked(ref, request, `${NOT_RECORDED}\n\n${UNRECORDED_MARKER}${marker}`)
  }
  const isResolved = await resolveThreadForComment(ref, thread.id)
    .then(() => true)
    .catch(() => false)
  return { request, marker, isRecorded, isResolved }
}

/**
 * Weighs the pull request without the findings just dismissed, all of them at once: a recompute
 * takes one that studio has not recorded yet for answered on GitHub, and drops what the console
 * could have brought back.
 */
export async function countDismissals(ref: PrRef, dismissals: Dismissal[], isSilent = false) {
  if (dismissals.length === 0) return
  const left = whatIsLeft(await applyDecision(ref))
  const said = `Dismissed — not raised again on \`${ref.owner}/${ref.repo}\`.`
  for (const { request, marker, isRecorded, isResolved } of dismissals) {
    // A 👎 needs no answer — every reply lands on the PR as one more "commented" review — unless
    // something failed and the thread would otherwise sit open with no word on why.
    if (!isRecorded || (isSilent && isResolved)) continue
    await replyWhereAsked(
      ref,
      request,
      `${[said, left].filter(Boolean).join(' ')}\n\n${DISMISSED_MARKER}${marker}`,
    )
  }
}

/** `@code-whiskers ignore` on one of the reviewer's own threads; the reply says what is left. */
export async function ignoreFinding(ref: PrRef, request: BotRequest, reason: string) {
  const dismissal = await dismissFinding(ref, request, reason)
  if (dismissal) await countDismissals(ref, [dismissal])
}
