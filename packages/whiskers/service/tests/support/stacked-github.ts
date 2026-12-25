import { afterAll, beforeEach, spyOn } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { mergePullRequest, type PrRef } from '../../src/review'
import { respond, signInAnswer } from './signed-in-github'
import { threadNode, threadsPage } from './threads'

const HOME = { owner: 'acme-labs', repo: 'checkout' }
const REPO = `/repos/${HOME.owner}/${HOME.repo}`
const STACK = 119
const MERGED_AS = '9'.repeat(40)
const QUEUE_ONLY = 'Changes must be made through the merge queue'
const ALLOWED = {
  allow_squash_merge: true,
  allow_merge_commit: true,
  allow_rebase_merge: true,
  allow_auto_merge: true,
}

/** One layer, on the branch of the one before it unless it has a `base` of its own. */
export type Layer = {
  number: number
  head: string
  base?: string
  /** The heads that are in this one. */
  holds: string[]
  state: 'open' | 'closed' | 'merged'
  isDraft?: boolean
  mergeableState?: string
  runs?: { name: string; status?: string; conclusion?: string | null }[]
  /** A blocker of ours whose conversation somebody opened again. */
  isDisputed?: boolean
}

type Asked = { route: string; body: Record<string, unknown> }

export const sha = (letter: string) => letter.repeat(40)
export const refOf = (number: number): PrRef => ({ ...HOME, prNumber: number })
const branchOf = (number: number) => `layer-${number}`

/** #105, #106 and #107 are open on top of each other, the first of them on `main`. */
const threeLayers = (): Layer[] => [
  { number: 105, head: sha('a'), holds: [], state: 'open' },
  { number: 106, head: sha('b'), holds: [sha('a')], state: 'open' },
  { number: 107, head: sha('c'), holds: [sha('a'), sha('b')], state: 'open' },
]

const untouched = () => ({
  layers: threeLayers(),
  /** None of them is in a stack. */
  isUnstacked: false,
  rules: [] as { type: string; parameters?: object }[],
  /** Subjects of the latest commits on `main`. */
  history: ['One (#1)', 'Two (#2)'],
  /** How often somebody asks about a merge before it is done. */
  slowness: 0,
  hasQueue: false,
  /** Merges whatever a layer lacks. */
  isCareless: false,
  refusal: null as string | null,
  /** Answers to a merge that get lost on their way. */
  losses: 0,
  isUnderWay: false,
  coincidences: [] as { route: RegExp; happen: () => unknown }[],
  asked: [] as Asked[],
})

export const github = untouched()

export const layer = (number: number): Layer => {
  const found = github.layers.find((one) => one.number === number)
  if (!found) throw new Error(`no layer ${number}`)
  return found
}
export const merge = (number = 107, order: Partial<Parameters<typeof mergePullRequest>[0]> = {}) =>
  mergePullRequest({ pr: refOf(number), isAuto: false, head: layer(number).head, ...order })
export const asked = (route: RegExp) => github.asked.filter((one) => route.test(one.route))
/** Something that happens when GitHub is asked this the next time, before it answers. */
export const during = (route: RegExp, happen: () => unknown) =>
  github.coincidences.push({ route, happen })

/** All or none: GitHub merges a layer when each one has the newest commit of the one below. */
function mergedUpTo(number: number): object {
  const all = github.layers.filter((one) => one.number <= number && one.state === 'open')
  const isLinear = all.every((one, i) => i === 0 || one.holds.includes(all[i - 1]?.head ?? ''))
  const refusal = isLinear || github.isCareless ? github.refusal : 'The stack is not linear'
  if (refusal) return { status: 'failed', details: { message: refusal } }
  if (github.hasQueue) return { status: 'enqueued', details: { message: 'Added to the queue' } }
  for (const one of all) one.state = 'merged'
  return { status: 'merged', details: { message: 'Merged', sha: MERGED_AS } }
}

function pullAnswer(one: Layer) {
  const index = github.layers.indexOf(one)
  const below = github.layers[index - 1]
  return {
    number: one.number,
    node_id: `PR_${one.number}`,
    state: one.state === 'open' ? 'open' : 'closed',
    merged: one.state === 'merged',
    merged_at: one.state === 'merged' ? '2026-12-25T08:00:00Z' : null,
    merge_commit_sha: MERGED_AS,
    draft: one.isDraft ?? false,
    mergeable: true,
    mergeable_state: one.mergeableState ?? 'clean',
    head: { sha: one.head, ref: branchOf(one.number) },
    base: {
      ref: one.base ?? (below ? branchOf(below.number) : 'main'),
      repo: { full_name: `${HOME.owner}/${HOME.repo}` },
    },
    ...(!github.isUnstacked && {
      stack: { number: STACK, position: index + 1, base: { ref: 'main' } },
    }),
  }
}

function mergeAnswer(url: URL, one: Layer, uuid: string | undefined, head: unknown): Response {
  if (uuid) {
    github.slowness -= 1
    if (github.slowness >= 0) return respond(url, { status: 'pending', details: { uuid } })
    github.isUnderWay = false
    return respond(url, mergedUpTo(one.number))
  }
  if (one.state === 'merged') return respond(url, { status: 'merged', details: { sha: MERGED_AS } })
  if (github.isUnderWay) return respond(url, { message: 'Already asked for', uuid: 'm-1' }, 409)
  if (head !== one.head) return respond(url, { message: 'Head branch was modified' }, 422)
  github.isUnderWay = true
  return respond(url, { status: 'pending', details: { uuid: 'm-1' } }, 202)
}

function aboutPull(url: URL, method: string, path: string, head: unknown): Response | undefined {
  const [, number, action, uuid] = /^\/pulls\/(\d+)(?:\/([\w-]+)(?:\/(.+))?)?$/.exec(path) ?? []
  if (!number) return undefined
  const one = layer(Number(number))
  if (action === 'merge-async') return mergeAnswer(url, one, uuid, head)
  if (action === 'merge') {
    if (github.hasQueue) return respond(url, { message: QUEUE_ONLY }, 405)
    if (!github.isUnstacked) return respond(url, { message: 'Not for a stack' }, 422)
    one.state = 'merged'
    return respond(url, { sha: MERGED_AS })
  }
  return method === 'GET' && !action ? respond(url, pullAnswer(one)) : undefined
}

function answer(url: URL, method: string, body: Asked['body']): Response {
  const path = url.pathname.replace(REPO, '')
  const known = signInAnswer(url) ?? aboutPull(url, method, path, body.sha)
  if (known) return known
  if (url.pathname === '/graphql') {
    const { pr } = (body.variables ?? {}) as { pr?: number }
    const isDisputed = github.layers.some((one) => one.number === pr && one.isDisputed)
    const switchedOn = { enablePullRequestAutoMerge: { clientMutationId: null } }
    return respond(url, {
      data: { ...threadsPage(isDisputed ? [threadNode()] : []), ...switchedOn },
    })
  }
  const [, lower = '', upper] = /^\/compare\/(\w+)\.\.\.(\w+)$/.exec(path) ?? []
  if (upper) {
    const isHeld = github.layers.find((one) => one.head === upper)?.holds.includes(lower)
    return respond(url, { behind_by: isHeld ? 0 : 1 })
  }
  if (path.endsWith('/check-runs')) {
    const runs = github.layers.find((one) => path.includes(one.head))?.runs ?? []
    const all = runs.map((run) => ({ status: 'completed', conclusion: 'success', ...run }))
    return respond(url, { total_count: all.length, check_runs: all })
  }
  if (path.endsWith('/status'))
    return respond(url, { state: 'pending', total_count: 0, statuses: [] })
  const isMain = url.searchParams.get('sha') === 'main'
  const byPath: Record<string, object> = {
    '': ALLOWED,
    [`/stacks/${STACK}`]: { pull_requests: github.layers.map(pullAnswer) },
    '/rules/branches/main': github.rules,
    '/branches/main': {},
    '/commits': (isMain ? github.history : []).map((message) => ({
      parents: [1],
      commit: { message },
    })),
  }
  return respond(url, byPath[path] ?? [])
}

/** Three layers, each found mergeable, and a GitHub that merges them as one. */
export function useStackedGithub(): void {
  const fetching = spyOn(globalThis, 'fetch')
  beforeEach(async () => {
    Object.assign(github, untouched())
    fetching.mockImplementation((async (input: Request | URL | string, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input)
      const method = init?.method ?? 'GET'
      const body = init?.body ? JSON.parse(String(init.body)) : {}
      const route = `${method} ${url.pathname.replace(REPO, '')}`
      github.asked.push({ route, body })
      const at = github.coincidences.findIndex((one) => one.route.test(route))
      if (at >= 0) await github.coincidences.splice(at, 1)[0]?.happen()
      const said = answer(url, method, body)
      if (method !== 'PUT' || github.losses === 0) return said
      github.losses -= 1
      throw new TypeError('fetch failed')
    }) as typeof fetch)
    await emptyTestDatabase(db)
    const known = github.layers.map(({ number, head }, index) => ({
      number,
      headSha: head,
      baseRef: index === 0 ? 'main' : branchOf(number - 1),
    }))
    await db.insert(pullRequestTable).values(known.map((pull) => ({ ...HOME, ...pull })))
    await db.insert(reviewTable).values(
      known.map(({ number, ...read }) => ({
        ...refOf(number),
        ...read,
        status: 'completed' as const,
        loopVerdict: 'mergeable' as const,
        round: 1,
        createdAt: new Date(Date.now() - 60_000),
      })),
    )
  })
  afterAll(() => fetching.mockRestore())
}
