import { describe, expect, test } from 'bun:test'
import { outcomeOf } from './utils'

const HOUR_MS = 3_600_000
const ago = (hours: number) => new Date(Date.now() - hours * HOUR_MS)

describe('outcomeOf', () => {
  const lastFiring = (status: 'delivered' | 'failed', isSending = false) => ({
    id: 'f',
    title: 'New issue in web',
    status,
    isSending,
    createdAt: ago(3),
  })

  test('says whether the last alert got through', () => {
    expect(outcomeOf({ lastFiredAt: ago(3), lastFiring: lastFiring('delivered') })).toEqual({
      text: 'Delivered 3h ago',
      tone: 'neutral',
    })
    expect(outcomeOf({ lastFiredAt: ago(3), lastFiring: lastFiring('failed') }).tone).toBe('error')
    expect(outcomeOf({ lastFiredAt: ago(3), lastFiring: lastFiring('failed', true) }).text).toBe(
      'Sending now',
    )
  })

  test('an old firing keeps its date, and a rule that never fired says so', () => {
    expect(outcomeOf({ lastFiredAt: ago(24 * 120), lastFiring: null }).text).toBe('Fired 120d ago')
    expect(outcomeOf({ lastFiredAt: null, lastFiring: null }).text).toBe('Never fired')
  })
})
