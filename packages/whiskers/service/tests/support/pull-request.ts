import { spyOn } from 'bun:test'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import * as access from '../../src/github-access'
import type { CheckOutput, PrRef } from '../../src/review'
import * as factory from '../../src/review/providers/factory'
import * as studio from '../../src/review/studio-client'
import type { ThreadNode } from '../../src/review/threads'
import type { MemoryNote, RepositorySettings } from '../../src/review/types'
import { type FakeGithub, fakeGithub, httpError } from './github'
import { BOT, COMMENTED_AT, commentIdOf, sayOn, threadsPage, threadUrl } from './threads'

const REVIEW_STATE: Record<string, string> = {
  APPROVE: 'APPROVED',
  REQUEST_CHANGES: 'CHANGES_REQUESTED',
  COMMENT: 'COMMENTED',
}
const PULL = '/repos/{owner}/{repo}/pulls/{pull_number}'

export const REF: PrRef = { owner: 'acme', repo: 'shop', prNumber: 41 }

type PostedComment = { path: string; line: number; body: string }
type PostedCheck = {
  id: number
  head: unknown
  status: unknown
  conclusion: unknown
  output: CheckOutput
}

/** One pull request on a GitHub that remembers what the bot does to it. */
export type PullRequest = {
  head: string
  diff: string
  /** What GitHub's compare answers for the commits since the last reviewed one. */
  delta: string
  changedSince: string[]
  state: 'open' | 'closed'
  threads: ThreadNode[]
  /** 🚀 and 😕 on a thread's first comment; its 👎 are the thread's own. */
  reacted: { on: number; content: 'rocket' | 'confused'; by: string }[]
  /** The files at the head, by path. */
  files: Record<string, string>
  reviews: { id: number; state: string; body: string; user: { login: string } }[]
  comments: { id: number; body: string; user: { login: string } }[]
  /** The reviewer's checks, oldest first; one under way has no conclusion. */
  checks: PostedCheck[]
  insiders: string[]
  /** The model's answer to each slice it is shown, and how many it was. */
  raises: (diff: string) => LlmFinding[] | Promise<LlmFinding[]>
  slices: string[]
  /** Studio's side: the findings people dismissed, as `file:title`, team memory, and settings. */
  dismissed: string[]
  memory: MemoryNote[]
  settings: Partial<RepositorySettings>
  /** What studio is told. Without `events`: a timer sends those, so one may be an earlier test's. */
  toStudio: { path: string; body: unknown }[]
  github: FakeGithub
}

function threadOf(comment: PostedComment, id: number): ThreadNode {
  const root = {
    author: { kind: 'Bot', login: BOT },
    authorAssociation: 'NONE',
    body: comment.body,
    url: threadUrl(id),
    createdAt: COMMENTED_AT,
  }
  return {
    id: `PRRT_${id}`,
    isResolved: false,
    isOutdated: false,
    path: comment.path,
    line: comment.line,
    originalLine: comment.line,
    resolvedBy: null,
    root: { nodes: [{ ...root, reactions: { nodes: [] } }] },
    latest: { nodes: [root] },
  }
}

/** A thread as GitHub's REST API lists it: its comments one by one, each naming the first. */
function restComments(node: ThreadNode, reacted: PullRequest['reacted']) {
  const [root] = node.root.nodes
  if (!root) return []
  const first = commentIdOf(root.url)
  const count = (content: string) =>
    reacted.filter((reaction) => reaction.on === first && reaction.content === content).length
  const reactions = {
    '-1': root.reactions.nodes.length,
    rocket: count('rocket'),
    confused: count('confused'),
  }
  return node.latest.nodes.map((said) => {
    const id = commentIdOf(said.url)
    return {
      id,
      path: node.path,
      line: node.isOutdated ? null : node.line,
      original_line: node.originalLine,
      body: said.body,
      user: { login: said.author?.login },
      ...(id === first ? { reactions } : { in_reply_to_id: first }),
    }
  })
}

/** The pull request as GitHub describes it, in its API and in its webhooks. */
export const describePull = (pull: PullRequest) => ({
  number: REF.prNumber,
  state: pull.state,
  title: 'Cart totals',
  body: '',
  user: { login: 'ana' },
  head: { sha: pull.head, ref: 'cart', repo: { full_name: 'acme/shop' } },
  base: { sha: 'base000', ref: 'main', repo: { id: 900, full_name: 'acme/shop' } },
  additions: 10,
  deletions: 2,
})

// Never used twice: what the bot remembers between calls is by comment.
let lastId = 0

export function openPullRequest(): PullRequest {
  const posted = new Map<number, unknown[]>()
  const threadById = (id: unknown) => {
    const node = pull.threads.find((thread) => thread.id === id)
    if (!node) throw httpError(404)
    return node
  }
  const changeThread = ({ id }: Record<string, unknown>, isResolved: boolean) =>
    Object.assign(threadById(id), { isResolved, resolvedBy: isResolved ? { login: BOT } : null })

  const review = (params: Record<string, unknown>) => {
    lastId += 1
    const id = lastId
    const inline = (params.comments ?? []) as PostedComment[]
    posted.set(
      id,
      inline.map((comment) => {
        lastId += 1
        pull.threads.push(threadOf(comment, lastId))
        return { html_url: threadUrl(lastId), body: comment.body }
      }),
    )
    const state = REVIEW_STATE[String(params.event)] ?? 'COMMENTED'
    pull.reviews.push({ id, state, body: String(params.body), user: { login: BOT } })
    return { id }
  }

  const restThreads = () => pull.threads.flatMap((node) => restComments(node, pull.reacted))

  const github = fakeGithub({
    [`GET ${PULL}`]: (params) => (params.mediaType ? pull.diff : describePull(pull)),
    'GET /repos/{owner}/{repo}/compare/{basehead}': (params) =>
      params.mediaType
        ? pull.delta
        : { status: 'ahead', files: pull.changedSince.map((filename) => ({ filename })) },
    'GET /repos/{owner}/{repo}/git/trees/{tree_sha}': { tree: [], truncated: false },
    'GET /repos/{owner}/{repo}/collaborators/{username}/permission': (params) => ({
      permission: pull.insiders.includes(String(params.username)) ? 'write' : 'read',
    }),
    [`GET ${PULL}/reviews`]: () => pull.reviews,
    [`GET ${PULL}/comments`]: () => restThreads(),
    [`POST ${PULL}/reviews`]: review,
    [`GET ${PULL}/reviews/{review_id}/comments`]: (params) =>
      posted.get(Number(params.review_id)) ?? [],
    [`PUT ${PULL}/reviews/{review_id}/dismissals`]: (params) => {
      const standing = pull.reviews.find(({ id }) => id === params.review_id)
      if (standing) standing.state = 'DISMISSED'
      return {}
    },
    'GET /repos/{owner}/{repo}/issues/{issue_number}/comments': () => pull.comments,
    'POST /repos/{owner}/{repo}/issues/{issue_number}/comments': (params) => {
      lastId += 1
      pull.comments.push({ id: lastId, body: String(params.body), user: { login: BOT } })
      return { id: lastId }
    },
    'PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}': (params) => {
      const comment = pull.comments.find(({ id }) => id === params.comment_id)
      if (comment) comment.body = String(params.body)
      return {}
    },
    'POST /repos/{owner}/{repo}/check-runs': (params) => {
      const { head_sha: head, status, conclusion, output = {} } = params
      const id = pull.checks.length + 1
      pull.checks.push({ id, head, status, conclusion, output: output as CheckOutput })
      return { id }
    },
    'PATCH /repos/{owner}/{repo}/check-runs/{check_run_id}': (params) => {
      const { check_run_id: id, status, conclusion, output = {} } = params
      Object.assign(pull.checks[Number(id) - 1] ?? {}, { status, conclusion, output })
      return {}
    },
    'GET /repos/{owner}/{repo}/commits/{ref}/check-runs': (params) => ({
      check_runs: pull.checks
        .filter(({ head }) => head === params.ref)
        .slice(params.filter === 'all' ? 0 : -1),
    }),
    'GET /repos/{owner}/{repo}/pulls/comments/{comment_id}': ({ comment_id: id }) => {
      const found = restThreads().find((comment) => comment.id === id)
      if (!found) throw httpError(404)
      return found
    },
    'GET /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions': (params) => {
      const { comment_id: id, content } = params
      const node = pull.threads.find(({ root }) => root.nodes[0]?.url === threadUrl(Number(id)))
      const downvoters = node?.root.nodes[0]?.reactions.nodes.map(({ user }) => user?.login) ?? []
      const others = pull.reacted.filter((reaction) => reaction.on === id)
      return [
        ...downvoters.map((login) => ({ content: '-1', user: { login, type: 'User' } })),
        ...others.map((reaction) => ({
          content: reaction.content,
          user: { login: reaction.by, type: 'User' },
        })),
      ].filter((reaction) => reaction.content === content)
    },
    'POST /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions': {},
    'POST /repos/{owner}/{repo}/issues/comments/{comment_id}/reactions': {},
    'GET /repos/{owner}/{repo}/contents/{path}': ({ path }) => {
      const content = pull.files[String(path)]
      if (content === undefined) throw httpError(404)
      return { content: Buffer.from(content).toString('base64'), encoding: 'base64' }
    },
    [`POST ${PULL}/comments/{comment_id}/replies`]: ({ comment_id: id, body }) => {
      const node = pull.threads.find(({ root }) => root.nodes[0]?.url === threadUrl(Number(id)))
      if (!node) throw httpError(422, 'replies to replies are not supported')
      const comment = sayOn(node, { by: BOT, kind: 'Bot', body: String(body) })
      return { html_url: comment.url }
    },
    unresolveReviewThread: (params) => changeThread(params, false),
    resolveReviewThread: (params) => changeThread(params, true),
    addPullRequestReviewThreadReply: ({ id, body }) =>
      sayOn(threadById(id), { by: BOT, kind: 'Bot', body: String(body) }),
    reviewThreads: () => threadsPage(pull.threads),
  })

  const pull: PullRequest = {
    head: 'aaaaaaa1',
    diff: '',
    delta: '',
    changedSince: ['any.ts'],
    state: 'open',
    threads: [],
    reacted: [],
    files: {},
    reviews: [],
    comments: [],
    checks: [],
    insiders: ['ana'],
    raises: () => [],
    slices: [],
    dismissed: [],
    memory: [],
    settings: {},
    toStudio: [],
    github,
  }

  spyOn(access, 'hasGithubApp').mockReturnValue(true)
  spyOn(factory, 'reviewProvider').mockResolvedValue({
    id: 'openrouter',
    model: 'test/model',
    isAgentic: false,
    chunkChars: undefined,
    concurrency: 1,
    open: async () => ({
      retry: { maxAttempts: 1, splitsOnTimeout: false },
      review: async (diff) => {
        pull.slices.push(diff)
        return { findings: await pull.raises(diff), summary: 'Adds totals.', verdict: 'approve' }
      },
      close: async () => {},
    }),
    probe: async () => ({ findings: [], summary: '', verdict: 'approve' }),
    status: async () => ({
      provider: 'openrouter',
      model: 'test/model',
      isAgentic: false,
      credentials: [{ name: 'OPENROUTER_API_KEY', isSet: true }],
      executable: null,
      problems: [],
    }),
  })
  const studioSays = (): Record<string, unknown> => ({
    suppressions: pull.dismissed.map((itemRef) => ({
      itemKind: 'finding',
      itemRef,
      status: 'dismissed',
      note: null,
    })),
    memory: pull.memory,
    repository: pull.settings,
  })
  spyOn(studio, 'readFromStudio').mockImplementation(async (path, _params, fallback) => ({
    value: (studioSays()[path] ?? fallback) as typeof fallback,
    headers: new Headers(),
    isKnown: true,
  }))
  spyOn(studio, 'postToStudio').mockImplementation(async (path, body) => {
    if (path !== 'events') pull.toStudio.push({ path, body })
    return true
  })
  return pull
}
