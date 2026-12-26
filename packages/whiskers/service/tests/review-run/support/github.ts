import { PullRequestEventSchema } from '@code-whiskers/whiskers-domain'
import { BASE, diffBetween, diffOf, listOf, sha } from './changes'
import { BOT } from './constants'
import { answerToQuery, layerOf, layersOf, reviewRow } from './stacks'
import type { FakeCheck, FakeGithub, FakePull } from './types'

const nothingYet = (): FakeGithub => ({
  pulls: [],
  checks: [],
  checkHistory: [],
  comments: [],
  reviews: [],
  deliveries: [],
  redelivered: [],
  refusals: [],
  coincidences: [],
  calls: [],
  changedFiles: ['src/a.ts'],
  isRewritten: false,
  trees: {},
})

export const github = nothingYet()
/** The repository's own CI, green on every commit. */
const CI = { name: 'unit tests', status: 'completed', conclusion: 'success' }

export function resetGithub(): void {
  Object.assign(github, nothingYet())
}

export function refuse(
  calls: RegExp,
  status: number | null,
  times = Number.POSITIVE_INFINITY,
): void {
  github.refusals.push({ calls, status, times })
}

/** GitHub does what the next call that matches asks for, and its answer gets lost on the way. */
export function loseAnswer(calls: RegExp): void {
  github.refusals.push({ calls, status: 502, times: 1, isDone: true })
}

/** Has something happen, once, before GitHub answers the next call that matches. */
export function during(calls: RegExp, happen: () => Promise<unknown>): void {
  github.coincidences.push({ calls, happen })
}

let clock = Date.now() - 3_600_000
const tick = (): Date => {
  clock += 1_000
  return new Date(clock)
}

export function openPull(patch: Partial<FakePull> = {}): FakePull {
  const pull: FakePull = {
    owner: 'acme',
    repo: 'shop',
    number: 1,
    repositoryId: 900,
    title: 'Count money in cents',
    head: sha('a'),
    base: 'main',
    state: 'open',
    isMerged: false,
    isDraft: false,
    updatedAt: tick(),
    ...patch,
  }
  github.pulls.push(pull)
  return pull
}

/** Something happened to it on GitHub; the worker has not heard of it yet. */
export function change(pull: FakePull, patch: Partial<FakePull>): FakePull {
  return Object.assign(pull, patch, { updatedAt: tick() })
}

const described = (pull: FakePull) => ({
  number: pull.number,
  title: pull.title,
  body: 'Integers only.',
  state: pull.state,
  draft: pull.isDraft,
  user: { login: 'ana' },
  head: { ref: `change-${pull.number}`, sha: pull.head, repo: { full_name: 'ana/shop' } },
  base: {
    ref: pull.base,
    sha: BASE,
    repo: { id: pull.repositoryId, full_name: `${pull.owner}/${pull.repo}` },
  },
  stack: layerOf(pull),
  additions: pull.lines ?? 3,
  deletions: 1,
  created_at: new Date(pull.updatedAt.getTime() - 60_000).toISOString(),
  updated_at: pull.updatedAt.toISOString(),
  closed_at: pull.state === 'closed' ? pull.updatedAt.toISOString() : null,
  merged_at: pull.isMerged ? pull.updatedAt.toISOString() : null,
})

/** The webhook GitHub sends about a pull request as it is now. */
export const eventOf = (pull: FakePull, action: string, patch: Record<string, unknown> = {}) =>
  PullRequestEventSchema.parse({
    action,
    number: pull.number,
    pull_request: described(pull),
    repository: { name: pull.repo, owner: { login: pull.owner } },
    installation: { id: 7 },
    sender: { login: 'ana' },
    ...patch,
  })

const REVIEW_STATE: Record<string, string> = {
  APPROVE: 'APPROVED',
  REQUEST_CHANGES: 'CHANGES_REQUESTED',
}

const json = (body: unknown, status = 200, headers = {}) => Response.json(body, { status, headers })

const inWholeSeconds = (time: unknown): number =>
  Math.floor((time ? Date.parse(String(time)) : Date.now()) / 1_000)

function writeCheck(id: number | null, body: Record<string, unknown>): Response {
  const known = github.checks.find((check) => check.id === id)
  const check: FakeCheck = known ?? {
    id: github.checks.length + 1,
    name: String(body.name),
    headSha: String(body.head_sha),
    about: String(body.external_id ?? ''),
    status: 'queued',
    conclusion: null,
    startedAt: inWholeSeconds(body.started_at),
    detailsUrl: null,
    output: null,
  }
  if (!known) github.checks.push(check)
  const { status, conclusion, details_url: detailsUrl = check.detailsUrl, output } = body
  const endedAt = conclusion ? inWholeSeconds(body.completed_at) : null
  Object.assign(check, { status, conclusion: conclusion ?? null, detailsUrl, output, endedAt })
  const runs = github.checks.filter(({ headSha }) => headSha === check.headSha)
  github.checkHistory.push(structuredClone(runs))
  return json({ id: check.id }, known ? 200 : 201)
}

async function write(path: string, body: Record<string, unknown>): Promise<Response> {
  if (path === '/graphql') return json(answerToQuery(body, github.pulls))
  const redelivery = path.match(/^\/app\/hook\/deliveries\/(\d+)\/attempts$/)
  if (redelivery) {
    github.redelivered.push(Number(redelivery[1]))
    return json({}, 202)
  }
  const check = path.match(/\/check-runs(?:\/(\d+))?$/)
  if (check) return writeCheck(check[1] ? Number(check[1]) : null, body)
  const dismissed = path.match(/\/pulls\/\d+\/reviews\/(\d+)\/dismissals$/)
  const standing = github.reviews[Number(dismissed?.[1]) - 1]
  if (standing) {
    standing.state = 'DISMISSED'
    return json({})
  }
  const review = path.match(/\/pulls\/(\d+)\/reviews$/)
  if (review) {
    const { commit_id, event, body: text } = body as Record<string, string>
    github.reviews.push({
      number: Number(review[1]),
      commit: commit_id ?? '',
      state: REVIEW_STATE[event ?? ''] ?? 'COMMENTED',
      body: text ?? '',
      at: new Date(),
    })
    return json({ id: github.reviews.length }, 201)
  }
  const comment =
    path.match(/\/issues\/(\d+)\/comments$/) ??
    path.match(/\/pulls\/(\d+)\/comments\/\d+\/replies$/)
  if (comment) {
    github.comments.push({ number: Number(comment[1]), body: String(body.body) })
    return json({ id: github.comments.length, html_url: 'https://github.test/comment' }, 201)
  }
  const edited = github.comments[Number(path.match(/\/issues\/comments\/(\d+)$/)?.[1]) - 1]
  if (edited) {
    edited.body = String(body.body)
    return json({})
  }
  return json({ message: `nobody answers ${path}` }, 404)
}

/** Page by page, each naming the next one in a header, as GitHub does. */
function pageOf<Row>(url: URL, rows: Row[], bodyOf = (page: Row[]): unknown => page): Response {
  const from = Number(url.searchParams.get('cursor') ?? 0)
  const to = from + Number(url.searchParams.get('per_page') ?? 30)
  const next = new URL(url)
  next.searchParams.set('cursor', String(to))
  const headers = to < rows.length ? { link: `<${next}>; rel="next"` } : {}
  return json(bodyOf(rows.slice(from, to)), 200, headers)
}

const deliveryRows = () =>
  github.deliveries.map(({ deliveredAt, statusCode, ...delivery }) => ({
    ...delivery,
    delivered_at: new Date(deliveredAt).toISOString(),
    status_code: statusCode,
  }))

function read(url: URL, isDiff: boolean): Response {
  const path = url.pathname
  if (path === '/app/hook/deliveries') return pageOf(url, deliveryRows())
  if (path.endsWith('/installation')) return json({ id: 7 })
  if (path.includes('/compare/')) {
    if (isDiff) return new Response(diffBetween(path, github.pulls))
    const files = github.changedFiles.map((filename) => ({ filename }))
    return json({ status: github.isRewritten ? 'diverged' : 'ahead', files })
  }
  const tree = path.match(/\/git\/commits\/(\w+)$/)?.[1]
  if (tree) return json({ sha: tree, tree: { sha: github.trees[tree] ?? tree } })
  const commit = path.match(/\/commits\/(\w+)\/check-runs$/)
  if (commit) {
    const runs = github.checks
      .filter(({ headSha }) => headSha === commit[1])
      .slice(url.searchParams.get('filter') === 'all' ? 0 : -1)
      .toReversed()
      .map(({ headSha, about, detailsUrl, endedAt, output, ...run }) => ({
        ...run,
        head_sha: headSha,
        completed_at: endedAt ? new Date(endedAt * 1_000).toISOString() : null,
        external_id: about ?? '',
        details_url: detailsUrl,
        output: output ?? { title: null, summary: null, text: null },
      }))
    const asked = url.searchParams.has('check_name') ? runs : [...runs, CI]
    return pageOf(url, asked, (page) => ({ total_count: asked.length, check_runs: page }))
  }
  if (/\/commits\/\w+\/status$/.test(path)) {
    return json({ state: 'pending', total_count: 0, statuses: [] })
  }
  const pull = path.match(/\/pulls\/(\d+)(\/files)?$/)
  if (pull) {
    const found = github.pulls.find(({ number }) => number === Number(pull[1]))
    if (!found) return json({ message: 'Not Found' }, 404)
    if (pull[2]) return json(listOf(found))
    if (!isDiff) return json(described(found))
    if ((found.lines ?? 0) > 20_000) return json({ message: 'too_large' }, 406)
    return new Response(diffOf(found))
  }
  const stack = path.match(/\/stacks\/(\d+)$/)
  if (stack) {
    return json({ pull_requests: layersOf(Number(stack[1]), github.pulls).map(described) })
  }
  const reviewsOf = path.match(/\/pulls\/(\d+)\/reviews$/)
  if (reviewsOf) {
    const all = github.reviews.map(reviewRow)
    return json(all.filter(({ number }) => number === Number(reviewsOf[1])))
  }
  const commentsOf = path.match(/\/issues\/(\d+)\/comments$/)
  if (commentsOf) {
    const all = github.comments.map((one, index) => ({ ...one, id: index + 1, user: BOT }))
    return json(all.filter(({ number }) => number === Number(commentsOf[1])))
  }
  // Any review comment is taken for the first one of its thread.
  const reviewComment = path.match(/\/pulls\/comments\/(\d+)$/)
  if (reviewComment) return json({ id: Number(reviewComment[1]) })
  if (path.endsWith('/comments')) return json([])
  return json({ message: 'Not Found' }, 404)
}

async function answer(request: Request, url: URL): Promise<Response> {
  const call = `${request.method} ${url.pathname}`
  github.calls.push(call)
  const coincidence = github.coincidences.find(({ calls }) => calls.test(call))
  if (coincidence) {
    github.coincidences.splice(github.coincidences.indexOf(coincidence), 1)
    await coincidence.happen()
  }
  const refusal = github.refusals.find(({ calls, times }) => times > 0 && calls.test(call))
  if (refusal) {
    refusal.times -= 1
    const { status, isDone } = refusal
    if (isDone) await carryOut(request, url)
    if (status === null) return await new Promise<never>(() => {})
    return json({ message: `refused: ${call}` }, status)
  }
  return await carryOut(request, url)
}

async function carryOut(request: Request, url: URL): Promise<Response> {
  if (url.pathname.endsWith('/access_tokens')) {
    return json({ token: 't', expires_at: new Date(Date.now() + 3_600_000).toISOString() }, 201)
  }
  if (request.method !== 'GET') {
    const body = JSON.parse((await request.text()) || '{}') as Record<string, unknown>
    return await write(url.pathname, body)
  }
  return read(url, request.headers.get('accept')?.includes('diff') ?? false)
}

export async function answerAsGithub(request: Request): Promise<Response> {
  const response = await answer(request, new URL(request.url))
  // octokit reads the page after this one off the address, which a made-up response lacks.
  return Object.defineProperty(response, 'url', { value: request.url })
}
