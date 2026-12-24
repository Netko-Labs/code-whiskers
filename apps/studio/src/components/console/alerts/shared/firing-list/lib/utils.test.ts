import { describe, expect, test } from 'bun:test'
import type { AlertDelivery, AlertFiring } from '@/integrations/alerts-api'
import { firingNotes, firingTarget, isMissed } from './utils'

const ORIGIN = 'https://whiskers.netko.dev'
const firing = (overrides: Partial<AlertFiring> = {}): AlertFiring => ({
  id: 'f1',
  ruleId: 'r1',
  ruleName: 'Checkout',
  installationId: 1,
  trigger: 'error_rate',
  subjectKind: 'project',
  subjectRef: '7',
  projectId: '7',
  title: '120 errors in 5 min in shop',
  text: 'Over the threshold of 100.',
  url: `${ORIGIN}/console/issues?scope=project%3A7`,
  status: 'delivered',
  deliveries: [],
  createdAt: new Date('2026-10-05T00:00:00Z'),
  ...overrides,
})

const delivery = (name: string, overrides: Partial<AlertDelivery> = {}): AlertDelivery => ({
  integrationId: name,
  name,
  kind: 'slack',
  isDelivered: false,
  error: null,
  ...overrides,
})

describe('firingTarget', () => {
  test('an issue and a review open their own page in the console', () => {
    expect(firingTarget(firing({ subjectKind: 'issue', subjectRef: 'i1' }), ORIGIN)).toEqual({
      kind: 'issue',
      issueId: 'i1',
    })
    const review = firing({
      subjectKind: 'review',
      subjectRef: 'r9',
      url: 'https://github.com/netko-labs/shop/pull/12',
    })
    expect(firingTarget(review, ORIGIN)).toEqual({ kind: 'review', reviewId: 'r9' })
  })

  test('too many errors in a project open the issues of that project', () => {
    expect(firingTarget(firing(), ORIGIN)).toEqual({ kind: 'project', projectId: '7' })
  })

  test('without a subject the link of the notice decides, inside the console or out', () => {
    expect(firingTarget(firing({ subjectRef: null }), ORIGIN)).toEqual({
      kind: 'internal',
      href: '/console/issues?scope=project%3A7',
    })
    const old = firing({ subjectRef: null, url: 'https://github.com/netko-labs/shop/pull/12' })
    expect(firingTarget(old, ORIGIN).kind).toBe('external')
  })

  test('no subject and no link, nowhere to go', () => {
    expect(firingTarget(firing({ subjectRef: null, url: null }), ORIGIN)).toEqual({ kind: 'none' })
  })
})

describe('firingNotes', () => {
  test('who has it, then who does not and what they answered', () => {
    const deliveries = [
      delivery('#ops', { isDelivered: true }),
      delivery('PagerDuty', { error: 'answered 503', attempts: 3 }),
    ]
    expect(firingNotes({ deliveries })).toEqual([
      { text: 'reached #ops', tone: 'neutral' },
      { text: 'PagerDuty answered 503, 3 attempts', tone: 'error' },
    ])
  })

  test('a delivery that still runs is not a failure', () => {
    const pendingSince = new Date()
    const [fresh, retrying] = firingNotes({
      deliveries: [
        delivery('#ops', { pendingSince }),
        delivery('#web', { pendingSince, error: 'did not answer within 8 s' }),
      ],
    })
    expect(fresh?.text).toBe('sending to #ops')
    expect(retrying).toEqual({
      text: '#web did not answer within 8 s, trying again',
      tone: 'warning',
    })
  })

  test('older firings and answers in other words still read', () => {
    const read = (error: string | null) =>
      firingNotes({ deliveries: [delivery('#ops', { error })] })[0]?.text
    expect(read('webhook answered 404')).toBe('#ops answered 404')
    expect(read('certificate expired')).toBe('#ops: certificate expired')
    expect(read(null)).toBe('#ops did not take it')
  })

  test('nobody to tell is said as such', () => {
    expect(firingNotes({ deliveries: [] })).toEqual([
      { text: 'its rule had no destination', tone: 'warning' },
    ])
  })

  test('opening the line, our words start with a capital and a name stays as it was given', () => {
    const opens = (...deliveries: AlertDelivery[]) => firingNotes({ deliveries }, true)[0]?.text
    expect(opens()).toBe('Its rule had no destination')
    expect(
      opens(delivery('#web', { isDelivered: true }), delivery('#ops', { isDelivered: true })),
    ).toBe('Reached #ops and #web')
    expect(opens(delivery('#ops', { pendingSince: new Date() }))).toBe('Sending to #ops')
    expect(opens(delivery('pager', { error: 'answered 503' }))).toBe('pager answered 503')
  })
})

test('an alert is missed until it arrives, also while it is tried again', () => {
  const missed = (status: AlertFiring['status'], ...deliveries: AlertDelivery[]) =>
    isMissed({ status, deliveries, isSending: deliveries.some((one) => one.pendingSince) })
  const pendingSince = new Date()
  expect(missed('partial', delivery('#ops', { error: 'answered 503' }))).toBe(true)
  expect(missed('undelivered', delivery('#ops', { error: 'answered 503', pendingSince }))).toBe(
    true,
  )
  expect(missed('undelivered', delivery('#ops', { pendingSince }))).toBe(false)
  expect(missed('delivered', delivery('#ops', { isDelivered: true }))).toBe(false)
})
