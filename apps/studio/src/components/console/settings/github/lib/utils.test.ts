import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import type { Installation } from '@/integrations/studio-api'
import {
  canDisconnect,
  connectedState,
  decisionFailure,
  decisionMessage,
  lastCheckOf,
  syncMessage,
  waitingState,
  withDecision,
} from './utils'

const NOW = new Date('2026-12-20T12:00:00Z')
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000)

const installation = (patch: Partial<Installation> = {}): Installation => ({
  installationId: 1,
  login: 'acme-labs',
  name: null,
  avatarUrl: null,
  accountType: 'Organization',
  status: 'approved',
  isMine: true,
  installedBy: null,
  requestedAt: null,
  syncedAt: hoursAgo(1),
  uninstalledAt: null,
  members: 3,
  repositories: 6,
  watched: 4,
  ...patch,
})

describe('connectedState', () => {
  test('counts what comes through the account', () => {
    expect(connectedState(installation(), NOW)).toEqual({
      state: 'closed',
      tone: 'neutral',
      text: 'Connected · 4 of 6 repositories watched · 3 members',
    })
    const large = installation({ repositories: 3120, watched: 2999 })
    expect(connectedState(large, NOW).text).toContain('2,999 of 3,120 repositories')
  })

  test('an account GitHub stopped listing says so instead of reading as connected', () => {
    const { state, text } = connectedState(installation({ syncedAt: hoursAgo(75) }), NOW)
    expect(state).toBe('broken')
    expect(text).toContain('3d ago')
  })

  test('one that was uninstalled is not connected, however lately GitHub listed it', () => {
    const { state, text } = connectedState(installation({ uninstalledAt: hoursAgo(5) }), NOW)
    expect(state).toBe('broken')
    expect(text).toBe('Uninstalled on GitHub 5h ago · nothing in it is reviewed')
  })

  test('one that was just approved explains why it is still empty', () => {
    const fresh = installation({ syncedAt: null, members: 0, repositories: 0, watched: 0 })
    expect(connectedState(fresh, NOW).text).toStartWith('Approved.')
  })
})

describe('waitingState', () => {
  test('says since when first, so a long login never pushes it out, then who installed it', () => {
    const asked = installation({ status: 'waiting', installedBy: 'kei', requestedAt: hoursAgo(5) })
    expect(waitingState(asked, NOW).text).toBe('Waiting 5h · installed by @kei')
    expect(waitingState({ ...asked, installedBy: null }, NOW).text).toBe('Waiting 5h')
  })
})

describe('canDisconnect', () => {
  const mine = installation()
  const theirs = installation({ installationId: 2, isMine: false })

  test('not the only way in, also when another account is connected through someone else', () => {
    expect(canDisconnect(mine, [mine])).toBe(false)
    expect(canDisconnect(mine, [mine, theirs])).toBe(false)
    expect(canDisconnect(theirs, [mine, theirs])).toBe(true)
  })
})

describe('withDecision', () => {
  test('moves only the one decided on', () => {
    const list = [
      installation({ status: 'waiting' }),
      installation({ installationId: 2, status: 'waiting' }),
    ]
    expect(withDecision(list, 2, true).map((one) => one.status)).toEqual(['waiting', 'approved'])
    expect(withDecision(list, 1, false).map((one) => one.status)).toEqual(['ignored', 'waiting'])
  })
})

describe('what a decision says', () => {
  const waiting = installation({ status: 'waiting' })
  const connected = installation()

  test('names the account and what became of it', () => {
    expect(decisionMessage({ installation: waiting, isApproved: true })).toBe(
      'acme-labs is approved: its people can sign in now',
    )
    expect(decisionMessage({ installation: waiting, isApproved: false })).toBe(
      'acme-labs is ignored',
    )
    expect(decisionMessage({ installation: connected, isApproved: false })).toBe(
      'acme-labs is disconnected',
    )
  })

  test('when it did not happen: what stays as it was, and why', () => {
    const onlyWayIn = new ResponseError('It is your only way in.', 409)
    expect(decisionFailure({ installation: connected, isApproved: false }, onlyWayIn)).toBe(
      'acme-labs was not disconnected: It is your only way in.',
    )
    expect(
      decisionFailure(
        { installation: waiting, isApproved: true },
        new TypeError('Failed to fetch'),
      ),
    ).toBe('acme-labs was not approved: the server did not answer. Try again in a moment.')
  })
})

describe('syncMessage', () => {
  test('counts with the right plural, or says why nothing synced', () => {
    expect(syncMessage({ organizations: 1, repositories: 1, waiting: [] })).toBe(
      'GitHub lists 1 account and 1 repository for you',
    )
    expect(syncMessage({ organizations: 2, repositories: 30, waiting: [] })).toBe(
      'GitHub lists 2 accounts and 30 repositories for you',
    )
    expect(
      syncMessage({ organizations: 0, repositories: 0, waiting: [], skipped: 'no-github-account' }),
    ).toMatch(/No GitHub account/)
  })
})

describe('lastCheckOf', () => {
  test('the newest sync, or null before any', () => {
    expect(lastCheckOf([installation({ syncedAt: null })])).toBeNull()
    expect(lastCheckOf([installation({ syncedAt: hoursAgo(9) }), installation()])).toEqual(
      hoursAgo(1),
    )
  })
})
