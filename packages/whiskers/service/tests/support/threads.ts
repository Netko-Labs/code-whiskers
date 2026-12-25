import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { renderFindingComment } from '../../src/review/render'
import type { ThreadComment, ThreadNode } from '../../src/review/threads'
import { rewrite } from './rewrite'

export const BOT = 'code-whiskers'
/** Its login where a test gives the instance another App. */
export const botLogin = () => whiskersEnvConfig.github.botHandle
export const COMMENTED_AT = '2026-12-20T10:00:00Z'
const COMMENTED_ON = 'aaaaaaa1'

type Said = { by: string; association?: string; body: string; kind?: string; at?: string }

type ThreadSpec = {
  id?: string
  comment?: number
  file?: string
  line?: number | null
  title?: string
  severity?: LlmFinding['severity']
  fingerprint?: string
  sinceRound?: number
  isResolved?: boolean
  isOutdated?: boolean
  resolvedBy?: string | null
  said?: Said[]
  downvotedBy?: string[]
}

/** An inline comment as a review posts it. */
export type PostedComment = { path: string; line: number; body: string }

/** 🚀 or 😕 on a thread's first comment; its 👎 are the thread's own. */
export type Reacted = { on: number; content: 'rocket' | 'confused'; by: string }

export const threadUrl = (comment: number) =>
  `https://github.com/acme/shop/pull/41#discussion_r${comment}`
export const commentIdOf = (url: string) => Number(/\d+$/.exec(url)?.[0])

let lastSaid = 90_000

function commentOf({ by, association = 'NONE', body, kind = 'User', at }: Said, id: number) {
  return {
    author: { kind, login: by },
    authorAssociation: association,
    body,
    url: threadUrl(id),
    createdAt: at ?? COMMENTED_AT,
  } satisfies ThreadComment
}

/** Adds a comment to a thread, as whoever says it. */
export function sayOn(node: ThreadNode, said: Said): ThreadComment {
  lastSaid += 1
  const comment = commentOf(said, lastSaid)
  node.latest.nodes.push(comment)
  return comment
}

/** The bot's thread on a line, or its first one; a test that finds none proves nothing. */
export function threadOn({ threads }: { threads: ThreadNode[] }, line?: number): ThreadNode {
  const node = threads.find((thread) => line === undefined || thread.line === line)
  if (!node) throw new Error(line === undefined ? 'no thread' : `no thread on line ${line}`)
  return node
}

/** What was said on that thread since the bot opened it. */
export const repliesOn = (...which: Parameters<typeof threadOn>): string[] =>
  threadOn(...which)
    .latest.nodes.slice(1)
    .map(({ body }) => body)
export const lastWordOn = (...which: Parameters<typeof threadOn>) =>
  threadOn(...which).latest.nodes.at(-1)?.body

/** Somebody resolves a conversation, or opens it again when `by` is null. */
export const resolveAs = (by: string | null, thread: ThreadNode | undefined): ThreadNode =>
  rewrite(thread, { isResolved: by !== null, resolvedBy: by === null ? null : { login: by } })

/** GitHub finds the thread's line on another commit, so many lines further down. */
export function countAnew(node: ThreadNode, oid: string, down: number): void {
  const [root] = node.root.nodes
  if (!root || node.line === null) throw new Error('no line to count anew')
  root.commit = { oid }
  node.line += down
}

/** A finding's thread as GitHub's GraphQL answers it. */
export function threadNode(spec: ThreadSpec = {}): ThreadNode {
  const id = spec.comment ?? 1
  const line = spec.line === undefined ? 10 : spec.line
  const finding = {
    file: spec.file ?? 'src/otp.ts',
    line,
    severity: spec.severity ?? 'high',
    category: 'bug' as const,
    title: spec.title ?? 'Codes can be guessed',
    body: 'Four digits and no attempt limit.',
    suggestion: null,
    evidence: '',
    fingerprint: spec.fingerprint ?? 'wf_0a1b2c',
    sinceRound: spec.sinceRound ?? 1,
  }
  const root = commentOf(
    {
      by: botLogin(),
      kind: 'Bot',
      body: renderFindingComment(finding),
      at: '2026-12-19T09:00:00Z',
    },
    id,
  )
  return {
    id: spec.id ?? `PRRT_${id}`,
    isResolved: spec.isResolved ?? false,
    isOutdated: spec.isOutdated ?? false,
    path: finding.file,
    line,
    originalLine: line,
    resolvedBy: spec.resolvedBy ? { login: spec.resolvedBy } : null,
    root: {
      nodes: [
        {
          ...root,
          commit: { oid: COMMENTED_ON },
          originalCommit: { oid: COMMENTED_ON },
          reactions: {
            nodes: (spec.downvotedBy ?? []).map((login) => ({
              createdAt: COMMENTED_AT,
              user: { login },
            })),
          },
        },
      ],
    },
    latest: {
      nodes: [root, ...(spec.said ?? []).map((said, at) => commentOf(said, id * 100 + at))],
    },
  }
}

/** The thread a posted inline comment opens, on that commit. */
export function threadOf(comment: PostedComment, id: number, oid: string): ThreadNode {
  const root = {
    author: { kind: 'Bot', login: botLogin() },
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
    root: {
      nodes: [{ ...root, commit: { oid }, originalCommit: { oid }, reactions: { nodes: [] } }],
    },
    latest: { nodes: [root] },
  }
}

/** A thread as GitHub's REST API lists it: its comments one by one, each naming the first. */
export function restComments(node: ThreadNode, reacted: Reacted[] = []) {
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
      created_at: said.createdAt,
      user: { login: said.author?.login },
      ...(id === first ? { reactions } : { in_reply_to_id: first }),
    }
  })
}

/** Every shape of the question at once: `comments` is how a thread is found by one of its own. */
export const threadsPage = (nodes: ThreadNode[]) => ({
  repository: {
    pullRequest: {
      reviewThreads: {
        pageInfo: { hasNextPage: false, endCursor: null },
        nodes: nodes.map((node) => ({
          ...node,
          comments: {
            nodes: node.latest.nodes.map(({ url }) => ({ databaseId: commentIdOf(url) })),
          },
        })),
      },
    },
  },
})
