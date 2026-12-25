import { afterAll, afterEach, beforeAll, beforeEach, setDefaultTimeout } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { pullRequestTable, type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc } from 'drizzle-orm'
import { forgetLimits } from '../../../src/limits/limits'
import { receivePullRequest } from '../../../src/review'
import { RETRY_DELAYS_MS, TELL_DELAYS_MS } from '../../../src/review/retry'
import { acceptReviews, land, ownFlights, ownReviewIds } from '../../../src/review/run/flights'
import { serveQueue } from '../../../src/review/run/queue'
import { isBusy } from '../../../src/shared/busy'
import { dropStudioCache } from '../../../src/shared/studio/studio-client'
import { answerAsGithub, eventOf, github, resetGithub } from './github'
import { answerAsModel, blocker, MODEL_KEY, model, resetModel } from './model'
import { resetRules, withRules } from './rules'
import type { FakeCheck, FakePull } from './types'

const STUDIO = 'https://studio.test'
const STUDIO_TOKEN = 'token-for-tests'
// Reviews take many steps, and a busy machine can need twenty times as long for each.
const PATIENCE_MS = 20_000
const TEST_TIMEOUT_MS = 60_000
const { app, openrouter } = whiskersEnvConfig
const reach = globalThis.fetch
const SCHEDULES = [RETRY_DELAYS_MS, TELL_DELAYS_MS]
const before = { ...app, schedules: SCHEDULES.map((delays) => [...delays]) }

const paused = new Set<string>()
const dismissed = new Set<string>()
let unreviewedPaths: string[] = []
let isAway = false
let credentials: Record<string, string> = {}
let cap: number | null = null

/** What a person sets in the console; a minute of the worker's cache is over at once. */
export const studio = {
  pause: (repository: string) => {
    paused.add(repository)
  },
  resumeAll: () => {
    paused.clear()
  },
  /** What nobody reviews in any repository. */
  list: (...patterns: string[]) => {
    unreviewedPaths = patterns
  },
  /** It stops answering, and the worker remembers as little of it as one that has just started. */
  leave: () => {
    isAway = true
    dropStudioCache('')
    forgetLimits()
  },
  comeBack: () => {
    isAway = false
    app.internalToken = STUDIO_TOKEN
  },
  /** The worker's env names no token, so it asks studio nothing. */
  disconnect: () => {
    app.internalToken = ''
  },
  /** By the title of a finding. Done a second time, it takes the first one back. */
  dismiss: (title: string) => {
    if (!dismissed.delete(title)) dismissed.add(title)
  },
  setKey: (key: string | undefined) => {
    credentials = key ? { OPENROUTER_API_KEY: key } : {}
    dropStudioCache('reviewer')
  },
  /** Reviews at the same time; null leaves it to the worker's env. */
  allow: (reviews: number | null) => {
    cap = reviews
    dropStudioCache('reviewer')
  },
}

/** The key in the worker's own env, which counts while studio has none to give. */
export function setWorkerKey(key: string): void {
  process.env.OPENROUTER_API_KEY = key
  openrouter.apiKey = key
}

function answerAsStudio({ pathname, searchParams }: URL): Response {
  // What the proxy in front of it says while its container is gone.
  if (isAway) return new Response('404 page not found', { status: 404 })
  if (pathname === '/api/internal/reviewer') {
    return Response.json({ settings: {}, credentials, limits: { maxConcurrentReviews: cap } })
  }
  if (pathname === '/api/internal/suppressions') {
    const dismissal = { itemKind: 'finding', status: 'dismissed', note: null }
    const refs = [...dismissed].map((title) => `src/a.ts:${title}`)
    return Response.json(refs.map((itemRef) => ({ ...dismissal, itemRef })))
  }
  if (pathname === '/api/internal/repositories/renamed') return Response.json({ ok: true })
  if (pathname !== '/api/internal/repository') return new Response(null, { status: 404 })
  return Response.json({
    isWatched: !paused.has(searchParams.get('repo') ?? ''),
    isDocsOnlySkipped: true,
    unreviewedPaths,
  })
}

/** Every account that has a pull request here has the App as well. */
const installations = () =>
  Response.json(github.pulls.map(({ owner }) => ({ id: 7, account: { id: 70, login: owner } })))

async function answer(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const request =
    input instanceof Request ? new Request(input, init) : new Request(String(input), init)
  const url = new URL(request.url)
  if (url.pathname === '/app/installations') return installations()
  if (url.origin === 'https://api.github.com') return await answerAsGithub(request)
  if (url.origin === 'https://openrouter.ai') return await answerAsModel(request)
  if (url.origin === STUDIO) return answerAsStudio(url)
  return await reach(input, init)
}

/** Waits for work that goes on after the call that started it. */
export async function until(what: string, isSo: () => boolean | Promise<boolean>): Promise<void> {
  const deadline = Date.now() + PATIENCE_MS
  while (!(await isSo())) {
    if (Date.now() > deadline) throw new Error(`waited ${PATIENCE_MS} ms for ${what}`)
    await Bun.sleep(5)
  }
}

/** Until this worker has nothing left to review. */
export const allDone = () =>
  until('every review to end', async () => {
    await serveQueue()
    return ownReviewIds().length === 0
  })

/** Until nothing is under way any more, also what nobody waits for. */
export const allQuiet = () =>
  until('the worker to be idle', async () => {
    await serveQueue()
    return ownReviewIds().length === 0 && !isBusy()
  })

/** As many attempts as ever, this far apart. */
function pace(ms: number): void {
  for (const delays of SCHEDULES) delays.fill(ms)
}

/** The next attempt is so far away that only news of the pull request can end the wait for it. */
export async function withSlowRetries(run: () => Promise<void>): Promise<void> {
  pace(60_000)
  try {
    await run()
  } finally {
    pace(1)
  }
}

/** For after a test: a review that hangs fails its own test, and not every test after it. */
export async function endReviews(): Promise<void> {
  acceptReviews()
  await allQuiet().finally(() => ownFlights().forEach(land))
}

/** Until this many calls to the model were made, answered or not. */
export const modelAsked = (times: number) =>
  until(`call ${times} to the model`, () => model.prompts.length >= times)

/** Oldest first. Rows of one insert share their time: those go by pull request and commit. */
export const allReviews = (): Promise<Review[]> => {
  const { createdAt, prNumber, headSha } = reviewTable
  return db.select().from(reviewTable).orderBy(asc(createdAt), asc(prNumber), asc(headSha))
}

export const allPulls = () =>
  db.select().from(pullRequestTable).orderBy(asc(pullRequestTable.number))

/** Opens it for the worker and has it read, with these blockers. */
export async function readPull(pull: FakePull, ...titles: string[]): Promise<void> {
  model.findings = titles.map(blocker)
  await receivePullRequest(eventOf(pull, 'opened'), 'push')
  await allDone()
}

/** Every review as `<commit>:<status>`, oldest first. */
export const statuses = async (): Promise<string[]> =>
  (await allReviews()).map(({ headSha, status }) => `${headSha[0]}:${status}`)

/** The check of a commit as GitHub shows it: the newest run counts. */
export const checkOf = (headSha: string) =>
  github.checks.filter((check) => check.headSha === headSha).at(-1)

/** What each check came to, oldest first. */
export const conclusions = () => github.checks.map(({ conclusion }) => conclusion)

const endOf = ({ endedAt }: FakeCheck) => endedAt ?? Number.POSITIVE_INFINITY

/** What GitHub may show of the runs of a commit: the one made last, or any of those that ended last. */
export function shownAmong(runs: FakeCheck[]): FakeCheck[] {
  const lastEnd = Math.max(...runs.map(endOf))
  return [...new Set([...runs.slice(-1), ...runs.filter((run) => endOf(run) === lastEnd)])]
}

/** The same for a commit, as `#<pull request> <conclusion>`. */
export const shownOn = (headSha: string): string[] => {
  const shown = shownAmong(github.checks.filter((check) => check.headSha === headSha))
  return [...new Set(shown.map(({ about, conclusion }) => `#${about} ${conclusion}`))]
}

/** What the bot said about reviews that broke, leaving its merge briefs out. */
export const failureComments = () =>
  github.comments.filter(({ body }) => body.includes('Review failed'))

/** The check of a commit that nobody waits for: it is finished after the call that dropped it. */
export async function finishedCheckOf(headSha: string) {
  await until(
    `the check of ${headSha[0]} to finish`,
    () => checkOf(headSha)?.status === 'completed',
  )
  return checkOf(headSha)
}

/** GitHub, studio and a model for one test file, all empty before each test. */
export function useFakeWorld(): void {
  setDefaultTimeout(TEST_TIMEOUT_MS)
  beforeAll(() => {
    globalThis.fetch = Object.assign(withRules(answer), { preconnect: reach.preconnect })
    app.webBaseUrl = STUDIO
    pace(1)
  })
  beforeEach(async () => {
    await emptyTestDatabase(db)
    resetGithub()
    resetModel()
    resetRules()
    dismissed.clear()
    studio.comeBack()
    studio.resumeAll()
    studio.list()
    studio.setKey(MODEL_KEY)
    studio.allow(null)
    setWorkerKey('')
  })
  afterEach(async () => {
    model.release()
    await endReviews()
  })
  afterAll(() => {
    globalThis.fetch = reach
    setWorkerKey('')
    Object.assign(app, { webBaseUrl: before.webBaseUrl, internalToken: before.internalToken })
    for (const [at, delays] of SCHEDULES.entries()) {
      delays.splice(0, delays.length, ...(before.schedules[at] ?? []))
    }
  })
}
