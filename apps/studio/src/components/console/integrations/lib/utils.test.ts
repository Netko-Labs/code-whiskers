import { describe, expect, test } from 'bun:test'
import type { ApiKey, Integration, Organization, Repository } from '@/integrations/studio-api'
import type { WhiskersProject, WhiskersService } from '@/integrations/whiskers'
import type { ConnectionRead } from './types'
import {
  agentsConnection,
  destinationsConnection,
  entryOf,
  errorsConnection,
  githubConnection,
  summaryOf,
  telemetryConnection,
} from './utils'

const AT = new Date('2026-10-05T00:00:00Z')
const LATER = new Date('2026-10-05T09:00:00Z')
const INSTALL_URL = 'https://github.com/apps/code-whiskers/installations/new'
const ANSWERED: ConnectionRead = { data: [], isPending: false, errorUpdateCount: 0 }
const WAITING: ConnectionRead = { data: undefined, isPending: true, errorUpdateCount: 0 }

const org = { login: 'acme', syncedAt: AT } as Organization
const repository = (name: string, isWatched: boolean) => ({ name, isWatched }) as Repository

const project = (name: string, overrides: Partial<WhiskersProject> = {}): WhiskersProject => ({
  id: name,
  name,
  repository: null,
  createdAt: AT,
  keys: [
    {
      id: 'k1',
      publicKey: 'p',
      label: 'Default',
      isEnabled: true,
      createdAt: AT,
      lastUsedAt: null,
    },
  ],
  issues: 0,
  lastEventAt: AT,
  ...overrides,
})

const destination = (name: string, overrides: Partial<Integration> = {}) =>
  ({ name, lastDeliveredAt: AT, lastError: null, ...overrides }) as Integration

const key = (name: string, overrides: Partial<ApiKey> = {}) =>
  ({ name, scope: 'loop', lastUsedAt: AT, revokedAt: null, ...overrides }) as ApiKey

describe('entryOf', () => {
  const failed = { data: undefined, isPending: false, errorUpdateCount: 1 }
  const statusOf = (...reads: ConnectionRead[]) =>
    entryOf('GitHub', reads, () => githubConnection([], [], INSTALL_URL)).status

  test('a failed read says so, whatever the other sources answered', () => {
    expect(statusOf(failed, ANSWERED)).toBe('failed')
    expect(statusOf(failed, WAITING)).toBe('failed')
  })

  test('nothing is claimed before every source has answered', () => {
    expect(statusOf(ANSWERED, WAITING)).toBe('loading')
    expect(statusOf(ANSWERED)).toBe('ready')
  })

  test('what was kept of the organization before is not said of this one', () => {
    expect(statusOf(ANSWERED, { ...ANSWERED, isPlaceholderData: true })).toBe('loading')
  })

  test('one that is asked again stays failed until it answers, and what was read stays', () => {
    expect(statusOf({ ...failed, isPending: true })).toBe('failed')
    expect(statusOf({ ...ANSWERED, errorUpdateCount: 2 })).toBe('ready')
  })
})

describe('summaryOf', () => {
  const github = entryOf('GitHub', [ANSWERED], () =>
    githubConnection([org], [repository('web', true)], INSTALL_URL),
  )
  const agents = entryOf('Coding agents', [ANSWERED], () => agentsConnection([]))
  const refused = entryOf('Alert destinations', [ANSWERED], () =>
    destinationsConnection(
      [destination('#ops'), destination('pager', { lastError: 'refused' })],
      true,
    ),
  )
  const waiting = entryOf('Logs and traces', [WAITING], () => telemetryConnection([], undefined))

  test('counts what is connected once every line is known', () => {
    expect(summaryOf([github, agents])).toEqual({ text: '1 of 2 connected', isTrouble: false })
    expect(summaryOf([github, waiting])).toBeNull()
  })

  test('never calls everything connected while one of them fails', () => {
    expect(summaryOf([github, refused])).toEqual({ text: '1 failing', isTrouble: true })
    expect(summaryOf([refused, waiting])?.text).toBe('1 failing')
  })
})

describe('GitHub', () => {
  test('without it, its row installs the App; only an unknown address goes through settings', () => {
    expect(githubConnection([], [], INSTALL_URL).link).toEqual({
      label: 'Connect GitHub',
      isStep: true,
      href: INSTALL_URL,
    })
    expect(githubConnection([], [], undefined).link).toMatchObject({
      to: '/console/settings/github',
    })
  })

  test('an App nobody lets review is not a connection yet', () => {
    const idle = githubConnection([org], [repository('web', false)], INSTALL_URL)
    expect(idle).toMatchObject({
      isConnected: false,
      state: 'acme · 1 repository, none of them reviewed',
      link: { to: '/console/repositories' },
    })
    expect(githubConnection([org], [], INSTALL_URL).state).toBe(
      'acme · no repository is shared with the App',
    )
  })

  test('what keeps the worker from it outranks the accounts, which are true and come to nothing', () => {
    const refused = (trouble: { app: string | null; webhooks: string | null }) =>
      githubConnection([org], [repository('web', true)], INSTALL_URL, trouble)
    const app = 'set GITHUB_APP_ID on the worker'
    const webhooks = 'set GITHUB_WEBHOOK_SECRET on the worker'

    expect(refused({ app, webhooks })).toMatchObject({
      isConnected: false,
      ring: { state: 'broken' },
      trouble: 'Whiskers cannot act on it',
      remedy: 'Set `GITHUB_APP_ID` on the worker.',
      seen: { at: AT },
      link: { to: '/console/settings/github' },
    })
    expect(refused({ app: null, webhooks })).toMatchObject({
      trouble: 'Its webhooks are turned away',
      remedy: 'Set `GITHUB_WEBHOOK_SECRET` on the worker.',
    })
    expect(refused({ app: null, webhooks: null }).isConnected).toBe(true)
    // Installing the App would lead nowhere until the worker can read it.
    expect(
      githubConnection([], [], INSTALL_URL, { app, webhooks: null }).link.isStep,
    ).toBeUndefined()
  })

  test('says how much of it is reviewed', () => {
    const repositories = [
      repository('web', true),
      repository('api', true),
      repository('docs', false),
    ]
    expect(githubConnection([org], repositories, INSTALL_URL)).toMatchObject({
      isConnected: true,
      state: 'acme · reviews pull requests in 2 of 3 repositories',
      seen: { verb: 'synced', at: AT },
    })
  })
})

describe('error SDKs', () => {
  test('a project whose keys are all off outranks how lively it was', () => {
    const off = project('checkout', { keys: [], lastEventAt: LATER })
    expect(errorsConnection([off, project('web')])).toMatchObject({
      isConnected: true,
      ring: { state: 'broken', label: 'Events turned away' },
      state: null,
      trouble: 'checkout turns every event away: no key is enabled',
      seen: { at: LATER },
    })
  })

  test('names the projects that have not sent anything', () => {
    const silent = project('worker', { lastEventAt: null })
    expect(errorsConnection([silent])).toMatchObject({
      isConnected: false,
      state: 'Waiting for a first event from worker',
      seen: null,
    })
    expect(errorsConnection([silent, project('web')])).toMatchObject({
      isConnected: true,
      ring: { state: 'progress', value: 0.5 },
      state: '1 of 2 projects · waiting for a first event from worker',
    })
  })

  test('waits for no error from a project that works by sending logs and traces', () => {
    const traced = project('gateway', { lastEventAt: null, lastSpanAt: LATER })
    expect(errorsConnection([traced, project('web')])).toMatchObject({
      ring: { state: 'closed' },
      state: '1 project: web',
    })
    expect(errorsConnection([traced])).toMatchObject({
      isConnected: false,
      state: 'No errors from gateway, only logs and traces',
    })
  })
})

describe('logs and traces', () => {
  const service = (name: string, lastSeen = AT) => ({ service: name, lastSeen }) as WhiskersService

  test('a quiet day of telemetry is a quiet day, not proof that nothing was ever sent', () => {
    expect(telemetryConnection([], { lastLogAt: AT, lastSpanAt: null })).toMatchObject({
      isConnected: true,
      ring: { label: 'Quiet' },
      state: 'Nothing in the last 24 hours',
      seen: { verb: 'last seen', at: AT },
      link: { label: 'Services' },
    })
    expect(telemetryConnection([], { lastLogAt: null, lastSpanAt: null })).toMatchObject({
      isConnected: false,
      seen: null,
      link: { label: 'Set it up', isStep: true },
    })
  })

  test('names who reported today, and goes by the later of a line and a span', () => {
    const latest = { lastLogAt: AT, lastSpanAt: LATER }
    expect(telemetryConnection([service('web'), service('api')], latest)).toMatchObject({
      isConnected: true,
      state: '2 services in the last 24 hours: api and web',
      seen: { at: LATER },
    })
  })

  test('a batch that arrived late does not make the rest look older than it is', () => {
    const late = { lastLogAt: AT, lastSpanAt: null }
    expect(telemetryConnection([service('web', LATER), service('api', AT)], late).seen).toEqual({
      verb: 'last seen',
      at: LATER,
    })
  })
})

describe('alert destinations', () => {
  test('one that fails speaks for the row, in the words of its service', () => {
    const failing = destination('PagerDuty', { lastError: 'answered 503' })
    expect(destinationsConnection([destination('#ops'), failing], true)).toMatchObject({
      isConnected: true,
      ring: { state: 'broken' },
      state: '1 of 2 failing',
      trouble: 'PagerDuty answered 503',
    })
    expect(destinationsConnection([failing], true)).toMatchObject({
      isConnected: false,
      state: null,
      trouble: 'PagerDuty answered 503',
    })
  })

  test('one whose URL can no longer be read is not connected', () => {
    const lost = destinationsConnection([destination('#ops', { isReadable: false })], true)
    expect(lost).toMatchObject({ isConnected: false, ring: { state: 'broken' } })
    expect(lost.trouble).toBe('#ops was stored under another ENCRYPTION_KEY: paste its URL again')
  })

  test('one nothing was sent to yet does not claim to work', () => {
    const fresh = destination('#ops', { lastDeliveredAt: null })
    expect(destinationsConnection([fresh], true).ring.label).toBe('Not used yet')
    const failing = destination('PagerDuty', { lastError: 'answered 503' })
    const { state, trouble } = destinationsConnection([fresh, failing], true)
    expect(`${state} ${trouble}`).not.toContain('work')
  })
})

test('what is not connected yet leads to where that is done', () => {
  const steps = [
    githubConnection([], [], undefined),
    errorsConnection([]),
    telemetryConnection([], undefined),
    destinationsConnection([], true),
    agentsConnection([]),
  ]
  expect(steps.map(({ link }) => link)).toMatchObject([
    { to: '/console/settings/github', isStep: true },
    { to: '/console/projects/new', isStep: true },
    { to: '/console/services', isStep: true },
    { to: '/console/alerts/destinations', isStep: true },
    { to: '/console/settings/api-keys', isStep: true },
  ])
})

test('only a review loop key that still works connects an agent', () => {
  const others = [key('ci', { scope: 'read' }), key('old', { revokedAt: AT })]
  expect(agentsConnection(others)).toMatchObject({
    isConnected: false,
    link: { label: 'Create a key', isStep: true },
  })
  expect(agentsConnection([...others, key('laptop', { lastUsedAt: null })])).toMatchObject({
    isConnected: false,
    state: '1 review loop key of yours: laptop',
  })
  expect(agentsConnection([key('laptop')])).toMatchObject({
    isConnected: true,
    seen: { verb: 'last used', at: AT },
  })
})
