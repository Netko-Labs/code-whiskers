import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'

// Config is parsed once per process; another test file may have loaded it first.
studioEnvConfig.whiskers.internalToken = 'internal-test-token'

const ID = '6762076c-880a-40ba-ac33-2830f16207d5'
const OPS = { installationId: 1, kind: 'slack', name: '#ops', url: 'https://hooks.example/x' }
const published: string[][] = []
let isSignedIn = true
let resent = 'sending'
let saved: unknown = { id: ID }
let refused = 'missing'

const realService = await import('@code-whiskers/studio-service')
mock.module('@code-whiskers/studio-service', () => ({
  ...realService,
  realtimeBus: { publish: (topics: string[]) => published.push(topics), subscribe: () => () => {} },
  auth: {
    api: {
      getSession: async () =>
        isSignedIn
          ? { user: { id: 'juan' }, session: { expiresAt: '2030-01-01T00:00:00.000Z' } }
          : null,
    },
  },
  armRulesAwaitingDestination: async () => undefined,
  createAlertRule: async () => refused,
  updateAlertRule: async () => refused,
  createIntegration: async () => saved,
  updateIntegration: async () => saved,
  resendAlertFiring: async () => resent,
  forgetProject: async () => undefined,
}))

const { alertRoutes } = await import('../src/routes/alerts')
const { integrationRoutes } = await import('../src/routes/integrations')
const { internalRoutes } = await import('../src/routes/internal')

const send = (
  app: { handle(request: Request): Response | Promise<Response> },
  method: string,
  path: string,
  body?: unknown,
  token = 'internal-test-token',
) =>
  app.handle(
    new Request(`http://studio.test${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      ...(method !== 'GET' && body !== undefined && { body: JSON.stringify(body) }),
    }),
  )

beforeEach(() => {
  published.length = 0
  isSignedIn = true
  resent = 'sending'
  saved = { id: ID }
})

describe('who may ask', () => {
  /** A body is checked before the session, so each has to be one its route would take. */
  const bodies: Record<string, unknown> = {
    'POST /alerts': { installationId: 1, name: 'New issues', triggers: ['new_issue'] },
    'POST /alerts/preview': { installationId: 1, triggers: ['new_issue'] },
    'PATCH /alerts/:id': { isMuted: true },
    'POST /integrations': OPS,
    'PATCH /integrations/:id': { name: '#ops' },
  }

  test('about rules, alerts and destinations: only someone who signed in', async () => {
    isSignedIn = false
    const answers: Record<string, number> = {}
    for (const app of [alertRoutes, integrationRoutes]) {
      for (const { method, path } of app.routes) {
        const route = `${method} ${path}`
        const response = await send(app, method, path.replace(':id', ID), bodies[route] ?? {})
        answers[route] = response.status
      }
    }
    expect(Object.keys(answers).length).toBeGreaterThan(12)
    expect(Object.entries(answers).filter(([, status]) => status !== 401)).toEqual([])
  })

  test('for the rules to check, or to send an alert: only the worker', async () => {
    const alert = { title: 'New issue', text: 'TypeError', url: 'https://studio.test/console' }
    for (const [method, path, body] of [
      ['GET', '/alert-rules', undefined],
      ['POST', `/alert-rules/${ID}/fire`, alert],
      ['POST', `/alert-rules/${ID}/quiet`, undefined],
      ['POST', '/alert-rules/evaluated', { ids: [ID], at: '2026-10-05T10:00:00.000Z' }],
      ['POST', '/projects/deleted', { projectId: 'p1' }],
    ] as const) {
      const response = await send(
        internalRoutes,
        method,
        `/internal${path}`,
        body,
        'internal-test-tokeX',
      )
      expect([path, response.status]).toEqual([path, 401])
    }
    expect(published).toEqual([])
  })
})

describe('a webhook address nobody can deliver to', () => {
  test('is refused with what is wrong with it, when added and when changed', async () => {
    for (const [problem, words] of [
      ['private', 'inside the network'],
      ['unresolved', 'cannot be found'],
    ] as const) {
      saved = problem
      const added = await send(integrationRoutes, 'POST', '/integrations', OPS)
      const changed = await send(integrationRoutes, 'PATCH', `/integrations/${ID}`, {
        url: OPS.url,
      })
      for (const response of [added, changed]) {
        expect(response.status).toBe(422)
        expect(await response.text()).toContain(words)
      }
    }
  })

  test('a change needs something to change, and a destination of yours', async () => {
    expect((await send(integrationRoutes, 'PATCH', `/integrations/${ID}`, {})).status).toBe(422)
    saved = null
    const response = await send(integrationRoutes, 'PATCH', `/integrations/${ID}`, { name: 'x' })
    expect(response.status).toBe(404)
  })
})

test('a rule that was not saved says what is in the way', async () => {
  const save = async (outcome: string) => {
    refused = outcome
    const rule = { installationId: 1, name: 'Shop', triggers: ['new_issue'], projectIds: ['p1'] }
    const written = await send(alertRoutes, 'POST', '/alerts', rule)
    const edited = await send(alertRoutes, 'PATCH', `/alerts/${ID}`, { projectIds: ['p1'] })
    return [written.status, edited.status, await edited.text()]
  }
  expect(await save('missing')).toEqual([403, 404, 'Not found'])
  expect(await save('worker_away')).toEqual([503, 503, expect.stringContaining('not answering')])
  expect(await save('foreign_project')).toEqual([
    422,
    422,
    expect.stringContaining('another organization'),
  ])
})

test('sending a firing again answers with why it cannot be sent', async () => {
  const resend = async (outcome: string) => {
    resent = outcome
    return (await send(alertRoutes, 'POST', `/alerts/firings/${ID}/resend`)).status
  }
  expect(await resend('sending')).toBe(200)
  expect(await resend('missing')).toBe(404)
  expect(await resend('no_destination')).toBe(422)
  expect(await resend('delivered')).toBe(409)
})

test('open consoles hear that a deleted project took its rules', async () => {
  const response = await send(internalRoutes, 'POST', '/internal/projects/deleted', {
    projectId: 'p1',
  })
  expect(response.status).toBe(200)
  expect(published).toEqual([['issues', 'triage', 'alerts']])
})
