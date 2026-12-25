import { generateText } from 'ai'
import { clampBody } from '../fix'
import {
  type BotRequest,
  fetchFileAtRef,
  fetchPrDiff,
  fetchPrHeadSha,
  findingProse,
  mentionModel,
  type PrRef,
  postPrComment,
  quote,
  replyWhereAsked,
  repositorySettings,
  selectChanges,
  type ThreadRoot,
} from '../review'
import { createDrafts } from '../shared/drafts'
import { numberedExcerpt } from '../shared/source'
import { AGENT_ANSWER_SYSTEM, ANSWER_TIMEOUT_MS } from './constants'
import { answerSystem } from './hints'
import { answerFrom } from './utils'

const EXCERPT_CONTEXT_LINES = 20

const answer = createDrafts(async (asked: { system: string; prompt: string }) => {
  const { text, finishReason } = await generateText({
    model: await mentionModel(),
    ...asked,
    abortSignal: AbortSignal.timeout(ANSWER_TIMEOUT_MS),
  })
  return answerFrom(text, finishReason)
})

/** What a thread is about: the comment that opened it, and the file at the head around its line. */
async function threadContext(ref: PrRef, thread: ThreadRoot): Promise<string> {
  const { path, line, isOutdated, author, body } = thread
  const headSha = await fetchPrHeadSha(ref)
  const source = await fetchFileAtRef(ref, path, headSha).catch(() => '')
  const excerpt = source && line ? numberedExcerpt(source, line, line, EXCERPT_CONTEXT_LINES) : ''
  const place = line ? `${path}:${line}` : path
  const where = isOutdated ? `${place} as it was; those lines have changed since` : place
  return [
    `Thread on ${where}, opened by ${author}:\n${clampBody(findingProse(body))}`,
    excerpt && `File at the PR head:\n${excerpt}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

/**
 * On a review thread the answer is grounded in the finding and the file at head; anywhere else in
 * the changes, as far as one prompt takes them, and then it ends with what it did not read. It
 * replies where it was asked, with `marker` hidden in the reply.
 */
export async function answerQuestion(
  ref: PrRef,
  request: BotRequest,
  question: string,
  marker = '',
): Promise<void> {
  const { author, isAgent, thread, body } = request
  // What stands before a mention belongs to the question; a reaction has no words of its own.
  const text = clampBody(body || question)
  const asked = `Question from ${author}:\n${text}`

  if (thread) {
    const system = isAgent ? AGENT_ANSWER_SYSTEM : answerSystem()
    const prompt = `${await threadContext(ref, thread)}\n\n${asked}`
    return await answer({ system, prompt }, (said) =>
      replyWhereAsked(ref, request, `${said}${marker}`),
    )
  }

  const { unreviewedPaths: unreviewed } = await repositorySettings(`${ref.owner}/${ref.repo}`)
  const changes = selectChanges(await fetchPrDiff(ref), { files: [], text, unreviewed })
  const prompt = `${changes.text}\n\n${asked}`
  await answer({ system: answerSystem(), prompt }, (said) =>
    postPrComment(
      ref,
      [quote(clampBody(question)), said, changes.note].filter(Boolean).join('\n\n'),
    ),
  )
}
