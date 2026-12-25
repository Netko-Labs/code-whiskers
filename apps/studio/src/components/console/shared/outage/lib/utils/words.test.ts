import { describe, expect, test } from 'bun:test'
import { connectionNote, outageReason } from './words'

describe('what the shell says about its servers', () => {
  test('nothing while changes arrive, and nothing before the first connection stands', () => {
    expect(connectionNote(null, 'connected')).toBeNull()
    expect(connectionNote(null, 'connecting')).toBeNull()
    expect(connectionNote(null, 'closed')).toBeNull()
  })

  test('one word for a lost connection, whoever noticed it first', () => {
    expect(connectionNote(null, 'reconnecting')?.text).toBe('Reconnecting')
    expect(connectionNote('away', 'connected')?.text).toBe('Reconnecting')
  })

  test('a worker in trouble is named, also while the socket comes back', () => {
    expect(connectionNote('unreachable', 'connected')?.text).toBe('Whiskers is not answering')
    expect(connectionNote('refused', 'reconnecting')?.text).toBe('Whiskers refuses studio')
  })

  test('only the reason a page gives itself may step back for that page', () => {
    expect(connectionNote('unreachable', 'connected')?.isReason).toBe(true)
    expect(connectionNote('away', 'reconnecting')?.isReason).toBeUndefined()
  })

  test('a page that did not load says why, and what has to happen', () => {
    expect(outageReason('unreachable')).toBe(
      'Whiskers is not answering. This page loads by itself once it does.',
    )
    expect(outageReason('refused')).toContain('INTERNAL_TOKEN has to be the same in both apps')
  })
})
