import { expect, test } from 'bun:test'
import type { RingSpec } from './types'
import {
  alertRing,
  arrivalRing,
  deployRing,
  destinationRing,
  firingRing,
  issueRing,
  keyRing,
  releaseRing,
  reviewRing,
  setupStepRing,
  signalRing,
  traceRing,
} from './utils'

const looksOf = (rings: RingSpec[]) => [
  ...new Set(rings.map(({ state, tone }) => `${state} ${tone}`)),
]

test('green closes what somebody waited for; what merely works is grey', () => {
  const now = new Date()
  const waitedFor = [
    issueRing({ status: 'resolved', level: 'error', badges: [] }),
    reviewRing({ status: 'completed', verdict: 'approve' }),
    setupStepRing({ isKnown: true, isDone: true }),
    arrivalRing('arrived'),
  ]
  const works = [
    alertRing({ state: 'armed', destinationCount: 1 }),
    firingRing({ status: 'delivered' }),
    destinationRing({ lastError: null, lastDeliveredAt: now }),
    keyRing({ isShut: false, lastUsedAt: now }),
    signalRing(now),
    deployRing({ isActive: true }),
    releaseRing({ newIssues: 0 }),
    traceRing({ isRootFailed: false, errors: 0 }),
  ]
  expect(looksOf(waitedFor)).toEqual(['closed resolved'])
  expect(looksOf(works)).toEqual(['closed neutral'])
})
