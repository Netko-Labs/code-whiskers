import { afterAll, afterEach, beforeAll, beforeEach, setDefaultTimeout } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { pullRequestTable, type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc } from 'drizzle-orm'
import { forgetLimits } from '../../../src/limits/limits'
import { RETRY_DELAYS_MS } from '../../../src/review/retry'
import { acceptReviews, land, ownFlights, ownReviewIds } from '../../../src/review/run/flights'
import { serveQueue } from '../../../src/review/run/queue'
import { dropStudioCache } from '../../../src/review/studio-client'
import { answerAsGithub, github, resetGithub } from './github'
import { answerAsModel, MODEL_KEY, model, resetModel } from './model'

const STUDIO = 'https://studio.test'
const STUDIO_TOKEN = 'token-for-tests'
// Reviews take many steps, and a busy machine can need twenty times as long for each.
const PATIENCE_MS = 20_000
const TEST_TIMEOUT_MS = 60_000
const { app, openrouter } = whiskersEnvConfig
const reach = globalThis.fetch
const before = { ...app, delays: [...RETRY_DELAYS_MS] }

const paused = new Set<string>()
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
  if (pathname === '/api/internal/suppressions') return Response.json([])
  if (pathname !== '/api/internal/repository') return new Response(null, { status: 404 })
  return Response.json({
    isWatched: !paused.has(searchParams.get('repo') ?? ''),
    isDocsOnlySkipped: true,
  })
}

async function answer(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const request =
    input instanceof Request ? new Request(input, init) : new Request(String(input), init)
  const url = new URL(request.url)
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

/** The next attempt is so far away that only news of the pull request can end the wait for it. */
export async function withSlowRetries(run: () => Promise<void>): Promise<void> {
  const quick = RETRY_DELAYS_MS.splice(0, RETRY_DELAYS_MS.length, 60_000, 60_000)
  try {
    await run()
  } finally {
    RETRY_DELAYS_MS.splice(0, RETRY_DELAYS_MS.length, ...quick)
  }
}

/** For after a test: a review that hangs fails its own test, and not every test after it. */
export async function endReviews(): Promise<void> {
  acceptReviews()
  await allDone().finally(() => ownFlights().forEach(land))
}

/** Until this many calls to the model were made, answered or not. */
export const modelAsked = (times: number) =>
  until(`call ${times} to the model`, () => model.prompts.length >= times)

export const allReviews = (): Promise<Review[]> =>
  db.select().from(reviewTable).orderBy(asc(reviewTable.createdAt))

export const allPulls = () =>
  db.select().from(pullRequestTable).orderBy(asc(pullRequestTable.number))

/** Every review as `<commit>:<status>`, oldest first. */
export const statuses = async (): Promise<string[]> =>
  (await allReviews()).map(({ headSha, status }) => `${headSha[0]}:${status}`)

/** The check of a commit as GitHub shows it: the newest run counts. */
export const checkOf = (headSha: string) =>
  github.checks.filter((check) => check.headSha === headSha).at(-1)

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
    globalThis.fetch = Object.assign(answer, { preconnect: reach.preconnect })
    app.webBaseUrl = STUDIO
    RETRY_DELAYS_MS.splice(0, RETRY_DELAYS_MS.length, 1, 1)
  })
  beforeEach(async () => {
    await emptyTestDatabase(db)
    resetGithub()
    resetModel()
    studio.comeBack()
    studio.resumeAll()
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
    RETRY_DELAYS_MS.splice(0, RETRY_DELAYS_MS.length, ...before.delays)
  })
}
