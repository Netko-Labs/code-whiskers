import { afterEach, beforeEach, mock, spyOn } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { AgentReplyBody } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { postAgentReply } from '../../src/agent-replies'
import * as answering from '../../src/agent-replies/after-review'
import { getPullRequestContract } from '../../src/queries'
import { CART, CART_DIFF, CART_LINES, cartChange, SKIPS, SUMS_ALL } from './cart'
import { openPullRequest, type PullRequest, REF } from './pull-request'
import { reviewPush } from './review-push'

const AGENT_MARK = '<!-- whiskers-agent-reply'

export const EYES = 'POST /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions'
export const OBJECTION = `The caller drops the header row itself; see ${CART}:12.`

/** What the check of an objection answers. */
export const ruling = (over = {}) =>
  JSON.stringify({ ruling: 'stands', reason: 'Line 11 slices the first item away.', ...over })
export const withdrawn = (over = {}) =>
  ruling({
    ruling: 'withdrawn',
    reason: 'The first item is a header.',
    file: CART,
    line: 12,
    evidence: CART_LINES[1],
    ...over,
  })

export const cartFile = (...above: string[]) =>
  [
    ...above,
    ...Array.from({ length: 9 }, (_, at) => `// line ${at + 1}`),
    'export function totalOf(items: Item[]) {',
    `  ${CART_LINES[0]}`,
    `  ${CART_LINES[1]}`,
    '}',
  ].join('\n')

/** A pull request with one open blocker, and a coding agent that answers on its thread. */
export function useOpenBlocker() {
  let pull: PullRequest
  let answers: Promise<void>[]

  beforeEach(async () => {
    await emptyTestDatabase(db)
    pull = openPullRequest()
    pull.diff = CART_DIFF
    pull.files[CART] = cartFile()
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
    answers = []
    const { answerAfterReview } = answering
    spyOn(answering, 'answerAfterReview').mockImplementation((...asked) => {
      const answer = answerAfterReview(...asked)
      answers.push(answer)
      return answer
    })
  })
  afterEach(async () => {
    await Promise.all(answers)
    mock.restore()
  })

  const contract = () => getPullRequestContract(REF.owner, REF.repo, REF.prNumber)
  const thread = () => {
    const node = pull.threads.find(({ line }) => line === 11)
    if (!node) throw new Error('no thread')
    return node
  }

  async function post(kind: AgentReplyBody['kind'], message: string) {
    const { blockers = [], suggestions = [] } = (await contract()) ?? {}
    const id = [...blockers, ...suggestions].find(({ title }) => title === SKIPS.title)?.id ?? ''
    return await postAgentReply({ pr: 'acme/shop#41', id, kind, message, agent: 'laptop' })
  }
  async function reply(kind: AgentReplyBody['kind'], message = OBJECTION) {
    const posted = await post(kind, message)
    if ('error' in posted) throw new Error(posted.error)
    return posted.url
  }
  /** The bot's own words after the agent's reply at `url`, once the work it started is done. */
  async function answerTo(url: string): Promise<string> {
    await Promise.all(answers)
    const said = thread().latest.nodes
    const at = said.findIndex((comment) => comment.url === url)
    if (at < 0) throw new Error(`no reply at ${url}`)
    const since = said.slice(at + 1)
    return since.flatMap(({ body }) => (body.includes(AGENT_MARK) ? [] : [body])).join('\n')
  }
  /** A push that changes the flagged line into `line`; it reads as asked for by `pull.raises`. */
  async function push(line: string = SUMS_ALL) {
    pull.head = 'bbbbbbb2'
    pull.diff = CART_DIFF.replace(CART_LINES[0], line)
    pull.delta = cartChange(11, CART_LINES[0], line)
    pull.files[CART] = cartFile().replace(CART_LINES[0], line)
    return await reviewPush(pull)
  }
  return {
    opened: () => pull,
    contract,
    thread,
    lastWord: () => thread().latest.nodes.at(-1)?.body ?? '',
    post,
    reply,
    answerTo,
    disagree: async (message?: string) => answerTo(await reply('disagree', message)),
    push,
  }
}
