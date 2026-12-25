import { type BotRequest, type PrRef, replyWhereAsked } from '../review'
import { parseRemember } from '../shared/bot'
import { writeToStudio } from '../shared/studio'
import { asCode } from '../shared/words'
import { MEMORY_BODY_MAX, NOT_DONE, NOT_SAVED } from './constants'
import { whyNotKept } from './failure'
import { rememberUsage } from './hints'
import { memoryLink, whereSaid } from './utils'

const KIND_LABEL = {
  rule: 'a rule',
  preference: 'a preference',
  dont_flag: 'something not to flag',
  context: 'context',
  lesson: 'a lesson',
} as const

/**
 * `@code-whiskers remember …` from a repo insider: a note on this repository that the next review
 * reads. On an inline thread it applies to that file only. Studio keeps it, editable and undoable.
 */
export async function rememberNote(ref: PrRef, request: BotRequest, text: string) {
  const reply = (body: string) => replyWhereAsked(ref, request, body)
  const note = parseRemember(text)
  if (!note) return await reply(rememberUsage())
  const { kind, body } = note
  if (body.length > MEMORY_BODY_MAX) {
    return await reply(
      `${NOT_SAVED}: that is ${body.length} characters, and a note takes ${MEMORY_BODY_MAX}, because every review reads it. Ask again with a shorter one, or with several.`,
    )
  }

  const repo = `${ref.owner}/${ref.repo}`
  const paths = request.thread ? [request.thread.path] : []
  const { isDone, status } = await writeToStudio('memory', {
    repo,
    kind,
    body,
    paths,
    source: 'review',
    sourceUrl: whereSaid(ref, request.thread),
    actor: request.author,
  })
  if (!isDone) {
    // Without an answer in time there is no telling.
    const outcome = status === null ? NOT_DONE.remember : NOT_SAVED
    return await reply(`${outcome}: ${whyNotKept('remember', status, repo)}`)
  }
  const where = [...paths, repo].map(asCode).join(' in ')
  await reply(
    `Remembered as ${KIND_LABEL[kind]} for ${where}. Every review from now on reads it; edit or undo it in ${memoryLink()}.`,
  )
}
