// conventions: >300 lines — one pretended pull request with all GitHub says of it; split when next touched
import { spyOn } from 'bun:test'
import type { LlmFinding, LlmRecheck } from '@code-whiskers/whiskers-domain'
import * as access from '../../src/github-access'
import type { CheckOutput, PrRef } from '../../src/review'
import * as factory from '../../src/review/providers/factory'
import { forgetDecisions } from '../../src/review/recompute/queue'
import type { ThreadNode } from '../../src/review/threads'
import type { MemoryNote, RepositorySettings } from '../../src/review/types'
import * as studio from '../../src/shared/studio/studio-client'
import { type FakeGithub, fakeGithub, httpError } from './github'
import { providerFor } from './provider'
import { allOpen } from './rulings'
import {
  botLogin,
  type PostedComment,
  type Reacted,
  resolveAs,
  restComments,
  sayOn,
  threadOf,
  threadsPage,
  threadUrl,
} from './threads'
import type { PostedCheck } from './types'

const REVIEW_STATE: Record<string, string> = {
  APPROVE: 'APPROVED',
  REQUEST_CHANGES: 'CHANGES_REQUESTED',
  COMMENT: 'COMMENTED',
}
const PULL = '/repos/{owner}/{repo}/pulls/{pull_number}'
const SENT_BY_A_TIMER = 'events'

export const REF: PrRef = { owner: 'acme', repo: 'shop', prNumber: 41 }

/** One pull request on a GitHub that remembers what the bot does to it. */
export type PullRequest = {
  head: string
  body: string
  diff: string
  /** What GitHub's compare answers for the commits since the last reviewed one, or since another. */
  delta: string
  deltaSince: Record<string, string>
  changedSince: string[]
  /** A force-push: earlier commits are no longer in the branch. */
  isRewritten: boolean
  state: 'open' | 'closed'
  threads: ThreadNode[]
  /** GitHub lets the bot resolve conversations. */
  isResolvable: boolean
  /** 🚀 and 😕 on a thread's first comment; its 👎 are the thread's own. */
  reacted: Reacted[]
  /** The files at the head, by path. */
  files: Record<string, string>
  reviews: { id: number; state: string; body: string; user: { login: string } }[]
  comments: { id: number; body: string; user: { login: string } }[]
  /** The reviewer's checks, oldest first; one under way has no conclusion. */
  checks: PostedCheck[]
  insiders: string[]
  /** The model's answer to each slice it is shown, those slices, and what it was told beside each. */
  raises: (diff: string) => LlmFinding[] | Promise<LlmFinding[]>
  slices: string[]
  contexts: string[]
  /** Its answer about the blockers left open, and each question it was asked about them. */
  rules: (question: string) => LlmRecheck | Promise<LlmRecheck>
  questions: string[]
  /** Studio's side: whether a member let the App in, dismissed findings as `file:title`, and so on. */
  isApproved: boolean
  dismissed: string[]
  memory: MemoryNote[]
  settings: Partial<RepositorySettings>
  /** What studio is asked for and does not answer. */
  unanswered: string[]
  /** What studio is told, without what a timer sends: that may be an earlier test's. */
  toStudio: { path: string; body: unknown }[]
  github: FakeGithub
}

/** The pull request as GitHub describes it, in its API and in its webhooks. */
export const describePull = (pull: PullRequest) => ({
  number: REF.prNumber,
  state: pull.state,
  closed_at: pull.state === 'closed' ? new Date().toISOString() : null,
  mergeable: true,
  mergeable_state: 'clean',
  title: 'Cart totals',
  body: pull.body,
  user: { login: 'ana' },
  head: { sha: pull.head, ref: 'cart', repo: { full_name: 'acme/shop' } },
  base: { sha: 'base000', ref: 'main', repo: { id: 900, full_name: 'acme/shop' } },
  additions: 10,
  deletions: 2,
})

// Never used twice: what the bot remembers between calls is by comment.
let lastId = 0

export function openPullRequest(): PullRequest {
  forgetDecisions()
  const posted = new Map<number, unknown[]>()
  const threadById = (id: unknown) => {
    const node = pull.threads.find((thread) => thread.id === id)
    if (!node) throw httpError(404)
    return node
  }
  const changeThread = ({ id }: Record<string, unknown>, isResolved: boolean) =>
    resolveAs(isResolved ? botLogin() : null, threadById(id))

  const review = (params: Record<string, unknown>) => {
    lastId += 1
    const id = lastId
    const inline = (params.comments ?? []) as PostedComment[]
    posted.set(
      id,
      inline.map((comment) => {
        lastId += 1
        pull.threads.push(threadOf(comment, lastId, String(params.commit_id)))
        return { html_url: threadUrl(lastId), body: comment.body }
      }),
    )
    const state = REVIEW_STATE[String(params.event)] ?? 'COMMENTED'
    pull.reviews.push({ id, state, body: String(params.body), user: { login: botLogin() } })
    return { id }
  }

  const restThreads = () => pull.threads.flatMap((node) => restComments(node, pull.reacted))

  const github = fakeGithub({
    [`GET ${PULL}`]: (params) => (params.mediaType ? pull.diff : describePull(pull)),
    'GET /repos/{owner}/{repo}/compare/{basehead}': (params) => {
      const [from = ''] = String(params.basehead).split('...')
      if (params.mediaType && from === 'base000') return pull.diff
      if (params.mediaType) return pull.deltaSince[from] ?? pull.delta
      return {
        status: pull.isRewritten ? 'diverged' : 'ahead',
        files: pull.changedSince.map((filename) => ({ filename })),
      }
    },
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
      pull.comments.push({ id: lastId, body: String(params.body), user: { login: botLogin() } })
      return { id: lastId }
    },
    'PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}': (params) => {
      const comment = pull.comments.find(({ id }) => id === params.comment_id)
      if (!comment) throw httpError(404)
      comment.body = String(params.body)
      return {}
    },
    'DELETE /repos/{owner}/{repo}/issues/comments/{comment_id}': (params) => {
      const at = pull.comments.findIndex(({ id }) => id === params.comment_id)
      if (at < 0) throw httpError(404)
      pull.comments.splice(at, 1)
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
      const check = pull.checks.find((one) => one.id === id)
      if (!check) throw httpError(404)
      Object.assign(check, { status, conclusion, output })
      return {}
    },
    'GET /repos/{owner}/{repo}/commits/{ref}/check-runs': (params) => ({
      check_runs: pull.checks
        .filter(({ head }) => head === params.ref)
        .slice(params.filter === 'all' ? 0 : -1),
    }),
    // GitHub's word on a commit nobody ever set a status on.
    'GET /repos/{owner}/{repo}/commits/{ref}/status': {
      state: 'pending',
      total_count: 0,
      statuses: [],
    },
    'GET /repos/{owner}/{repo}/pulls/comments/{comment_id}': ({ comment_id: id }) => {
      const found = restThreads().find((comment) => comment.id === id)
      if (!found) throw httpError(404)
      return found
    },
    'GET /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions': (params) => {
      const { comment_id: id, content } = params
      const node = pull.threads.find(({ root }) => root.nodes[0]?.url === threadUrl(Number(id)))
      const downvotes = node?.root.nodes[0]?.reactions.nodes ?? []
      const others = pull.reacted.filter((reaction) => reaction.on === id)
      return [
        ...downvotes.map(({ createdAt, user }) => ({
          id: createdAt,
          content: '-1',
          user: { login: user?.login, type: 'User' },
        })),
        ...others.map((reaction, at) => ({
          id: at,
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
      const comment = sayOn(node, { by: botLogin(), kind: 'Bot', body: String(body) })
      return { html_url: comment.url }
    },
    unresolveReviewThread: (params) => changeThread(params, false),
    resolveReviewThread: (params) => {
      if (!pull.isResolvable) throw httpError(403, 'Resource not accessible by integration')
      return changeThread(params, true)
    },
    addPullRequestReviewThreadReply: ({ id, body }) =>
      sayOn(threadById(id), { by: botLogin(), kind: 'Bot', body: String(body) }),
    ResolvedThreads: () => ({ pull0: threadsPage(pull.threads).repository }),
    reviewThreads: () => threadsPage(pull.threads),
  })

  const pull: PullRequest = {
    head: 'aaaaaaa1',
    body: '',
    diff: '',
    delta: '',
    deltaSince: {},
    changedSince: ['any.ts'],
    isRewritten: false,
    state: 'open',
    threads: [],
    isResolvable: true,
    reacted: [],
    files: {},
    reviews: [],
    comments: [],
    checks: [],
    insiders: ['ana'],
    raises: () => [],
    slices: [],
    contexts: [],
    rules: allOpen,
    questions: [],
    isApproved: true,
    dismissed: [],
    memory: [],
    settings: {},
    unanswered: [],
    toStudio: [],
    github,
  }

  spyOn(access, 'hasGithubApp').mockReturnValue(true)
  spyOn(factory, 'reviewProvider').mockResolvedValue(providerFor(pull))
  const studioSays = (): Record<string, unknown> => ({
    suppressions: pull.dismissed.map((itemRef) => ({
      itemKind: 'finding',
      itemRef,
      status: 'dismissed',
      note: null,
    })),
    memory: pull.memory,
    repository: pull.settings,
    installation: { isApproved: pull.isApproved, isKnown: true },
  })
  spyOn(studio, 'readFromStudio').mockImplementation(async (path, _params, fallback) => {
    const isKnown = !pull.unanswered.includes(path)
    const value = (isKnown ? (studioSays()[path] ?? fallback) : fallback) as typeof fallback
    return { value, headers: new Headers(), isKnown }
  })
  spyOn(studio, 'postToStudio').mockImplementation(async (path, body) => {
    if (path !== SENT_BY_A_TIMER) pull.toStudio.push({ path, body })
    return true
  })
  // Whoever says what posting comes to says it for both.
  spyOn(studio, 'writeToStudio').mockImplementation(async (path, body) => {
    const isDone = await studio.postToStudio(path, body)
    const value = path === 'findings/dismiss' ? { ok: true, noteId: crypto.randomUUID() } : null
    return { isDone, status: isDone ? 200 : null, value: isDone ? value : null }
  })
  return pull
}
