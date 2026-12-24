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
  replyWhereAsked,
  type ThreadRoot,
} from '../review'
import { numberedExcerpt } from '../shared/source'
import { AGENT_ANSWER_SYSTEM, ANSWER_SYSTEM, ANSWER_TIMEOUT_MS, MAX_DIFF_CHARS } from './constants'
import { answerFrom } from './utils'

const EXCERPT_CONTEXT_LINES = 20

async function generateAnswer(prompt: string, system = ANSWER_SYSTEM): Promise<string> {
  const { text, finishReason } = await generateText({
    model: await mentionModel(),
    system,
    prompt,
    abortSignal: AbortSignal.timeout(ANSWER_TIMEOUT_MS),
  })
  return answerFrom(text, finishReason)
}

function quoted(text: string): string {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
}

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
 * the PR diff. It replies where it was asked, with `marker` hidden in the reply.
 */
export async function answerQuestion(
  ref: PrRef,
  request: BotRequest,
  question: string,
  marker = '',
): Promise<void> {
  const { author, isAgent, thread } = request
  const asked = `Question from ${author}:\n${clampBody(question)}`

  if (thread) {
    const answer = await generateAnswer(
      `${await threadContext(ref, thread)}\n\n${asked}`,
      isAgent ? AGENT_ANSWER_SYSTEM : ANSWER_SYSTEM,
    )
    await replyWhereAsked(ref, request, `${answer}${marker}`)
    return
  }

  const diff = (await fetchPrDiff(ref)).slice(0, MAX_DIFF_CHARS)
  const answer = await generateAnswer(`Pull request diff:\n${diff}\n\n${asked}`)
  await postPrComment(ref, `${quoted(clampBody(question))}\n\n${answer}`)
}
