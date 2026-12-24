import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { renderFinding, renderFindingMarker } from '../../src/review/render'
import type { ThreadComment, ThreadNode } from '../../src/review/threads'

export const BOT = 'code-whiskers'
export const COMMENTED_AT = '2026-12-20T10:00:00Z'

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
      by: BOT,
      kind: 'Bot',
      body: `${renderFinding(finding)}${renderFindingMarker(finding)}`,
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
