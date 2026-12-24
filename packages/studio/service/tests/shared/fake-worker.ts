import { afterAll, beforeEach } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'
import type { LoopReview, LoopStatus } from '@code-whiskers/studio-domain'

export const HEAD = 'abcdef1234567890abcdef1234567890abcdef12'
export const NEWER = 'fedcba9876543210fedcba9876543210fedcba98'

type Route = 'status' | 'review' | 'contract' | 'readiness' | 'reply' | 'merge' | 'brief'

const PATHS: [RegExp, Route][] = [
  [/^\/internal\/loop\/status$/, 'status'],
  [/^\/internal\/loop\/review$/, 'review'],
  [/^\/internal\/loop\/readiness$/, 'readiness'],
  [/^\/internal\/loop\/reply$/, 'reply'],
  [/^\/internal\/loop\/merge$/, 'merge'],
  [/^\/v1\/reviews\/pr\/[^/]+\/[^/]+\/\d+\/brief$/, 'brief'],
  [/^\/v1\/reviews\/pr\/[^/]+\/[^/]+\/\d+$/, 'contract'],
]

export function status(patch: Partial<LoopStatus> = {}): LoopStatus {
  return {
    pr: 'acme-labs/checkout#418',
    state: 'running',
    head: HEAD,
    startedAt: new Date(0).toISOString(),
    endedAt: null,
    error: null,
    reviewedHead: null,
    verdict: null,
    round: null,
    blockers: 0,
    suggestions: 0,
    ...patch,
  }
}

export function review(patch: Partial<LoopReview> = {}): LoopReview {
  return {
    pr: 'acme-labs/checkout#418',
    head: HEAD,
    round: 2,
    verdict: 'needs_changes',
    blockers: [{ id: 'wf_7c1e', file: 'src/a.ts', line: 12, severity: 'high', title: 'A leak' }],
    suggestions: [],
    ...patch,
  }
}

/** Stands in for whiskers on the loop's routes: a test says what each answers, else it is a 404. */
export function fakeWorker() {
  const answers = new Map<Route, () => object>()
  const calls: { route: Route; url: URL; body: unknown; authorization: string | null }[] = []
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      const route = PATHS.find(([path]) => path.test(url.pathname))?.[1]
      const answer = route && answers.get(route)?.()
      if (!route || !answer) return Response.json({ error: 'not found' }, { status: 404 })
      const body = request.method === 'POST' ? await request.json() : null
      calls.push({ route, url, body, authorization: request.headers.get('authorization') })
      return answer instanceof Response ? answer : Response.json(answer)
    },
  })
  const original = { ...studioEnvConfig.whiskers }

  beforeEach(() => {
    answers.clear()
    calls.length = 0
    Object.assign(studioEnvConfig.whiskers, {
      url: server.url.origin,
      internalToken: 'internal-token',
    })
  })
  afterAll(async () => {
    Object.assign(studioEnvConfig.whiskers, original)
    await server.stop(true)
  })

  return {
    calls,
    answers: (route: Route, answer: () => object) => {
      answers.set(route, answer)
    },
    setReachable: (isReachable: boolean) => {
      studioEnvConfig.whiskers.url = isReachable ? server.url.origin : 'http://127.0.0.1:1'
    },
  }
}
