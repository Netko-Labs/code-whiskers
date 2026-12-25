import {
  applyDecision,
  type BotRequest,
  DISMISSED_MARKER,
  type PrRef,
  replyWhereAsked,
  resolveThreadForComment,
  type ThreadRoot,
  UNRECORDED_MARKER,
  whatIsLeft,
  whileDismissing,
} from '../review'
import { postToStudio, writeToStudio } from '../review/studio-client'
import type { StudioWrite } from '../review/types'
import {
  BROUGHT_BACK,
  BROUGHT_BACK_STATUS,
  DISMISSAL_NOTE_MAX,
  DISMISSED_HERE,
  IGNORE_OUTSIDE_THREAD,
  MEMORY_BODY_MAX,
  NOT_CLOSED,
  REASON_CUT,
} from './constants'
import { whyNotKept } from './failure'
import type { Dismissal, IgnoredFinding } from './types'
import { memoryLink, shorten, whereSaid } from './utils'

/** An older studio does not mention the note, because it keeps none by itself. */
const mentionsNote = (answer: unknown) =>
  answer !== null && typeof answer === 'object' && 'noteId' in answer

/** The decision and the lesson that comes with it, in one message: studio keeps both or neither. */
async function recordDismissal(
  ref: PrRef,
  thread: ThreadRoot,
  { title, note, lesson, actor, saidAt }: IgnoredFinding,
): Promise<StudioWrite> {
  const repo = `${ref.owner}/${ref.repo}`
  const { path } = thread
  const learn = {
    body: shorten(lesson, MEMORY_BODY_MAX),
    sourceUrl: whereSaid(ref, thread),
    actor,
  }
  const written = await writeToStudio('findings/dismiss', {
    repo,
    file: path,
    title,
    note: shorten(note, DISMISSAL_NOTE_MAX),
    learn,
    saidAt,
  })
  if (written.isDone && !mentionsNote(written.value)) {
    await postToStudio('memory', {
      repo,
      kind: 'dont_flag',
      paths: [path],
      source: 'review',
      ...learn,
    })
  }
  return written
}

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
  const { author, thread, saidAt } = request
  if (!thread?.finding) {
    await replyWhereAsked(ref, request, IGNORE_OUTSIDE_THREAD)
    return undefined
  }
  const { finding: title } = thread
  // A reaction, and only that has a marker, gives no reason worth remembering.
  const lesson = reason && !marker ? `${title} — ${reason}` : title
  const { isDone: isRecorded, status } = await recordDismissal(ref, thread, {
    title,
    note: `ignored on GitHub by @${author}${reason ? `: ${reason}` : ''}`,
    lesson,
    actor: author,
    saidAt,
  })
  if (status === BROUGHT_BACK_STATUS) {
    await replyWhereAsked(ref, request, BROUGHT_BACK)
    return undefined
  }
  const isResolved = await resolveThreadForComment(ref, thread.id)
    .then(() => true)
    .catch(() => false)
  // Said before the threads are read again: one closed for a 👎 without a word reads as recorded in
  // the console. One GitHub keeps open is not marked as closed, or it reads as opened again.
  if (!isRecorded) {
    const why = whyNotKept('ignore', status, `${ref.owner}/${ref.repo}`)
    const mark = isResolved ? UNRECORDED_MARKER : NOT_CLOSED
    await replyWhereAsked(ref, request, `${DISMISSED_HERE}: ${why}\n\n${mark}${marker}`)
  }
  const isReasonCut = lesson.length > MEMORY_BODY_MAX
  return { request, marker, isRecorded, isResolved, isReasonCut }
}

/**
 * Weighs the pull request without the findings just dismissed, all of them at once: one that studio
 * has not recorded yet would count as answered on GitHub, and leave the review for a while.
 */
export async function countDismissals(ref: PrRef, dismissals: Dismissal[], isSilent = false) {
  if (dismissals.length === 0) return
  const left = whatIsLeft(await applyDecision(ref))
  for (const { request, marker, isRecorded, isResolved, isReasonCut } of dismissals) {
    // A 👎 needs no answer — every reply lands on the PR as one more "commented" review — unless
    // something failed and the thread would otherwise sit open with no word on why.
    if (!isRecorded || (isSilent && isResolved)) continue
    const said = [
      `Dismissed — not raised again on \`${ref.owner}/${ref.repo}\`.`,
      left,
      isReasonCut && REASON_CUT,
      !isResolved && NOT_CLOSED,
      `To bring it back, retire its note in ${memoryLink()}.`,
    ]
    await replyWhereAsked(
      ref,
      request,
      `${said.filter(Boolean).join(' ')}\n\n${DISMISSED_MARKER}${marker}`,
    )
  }
}

/** `@code-whiskers ignore` on one of the reviewer's own threads; the reply says what is left. */
export async function ignoreFinding(ref: PrRef, request: BotRequest, reason: string) {
  await whileDismissing([request.thread], async () => {
    const dismissal = await dismissFinding(ref, request, reason)
    if (dismissal) await countDismissals(ref, [dismissal])
  })
}
