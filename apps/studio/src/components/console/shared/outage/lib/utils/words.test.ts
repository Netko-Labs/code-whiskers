import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import { connectionNote, errorReason, silentParty } from './words'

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

  test('a sentence blames the worker only once that is known', () => {
    expect(silentParty('unreachable')).toBe('Whiskers is not answering')
    expect(silentParty('degraded')).toBe('Whiskers runs without its database')
    expect(silentParty('away')).toBe('The server did not answer')
    expect(silentParty(null)).toBe('The server did not answer')
  })

  test('a page that did not load says why, and what has to happen', () => {
    expect(errorReason(null, null).text).toBe('The server did not answer.')
    expect(errorReason('unreachable', null).text).toBe(
      'Whiskers is not answering. This page loads by itself once it does.',
    )
    expect(errorReason('refused', null).text).toContain(
      'INTERNAL_TOKEN has to be the same in both apps',
    )
  })

  test('a refusal is no silence: it keeps its own words, and says what may help', () => {
    expect(errorReason(null, new ResponseError('at most 1000 projects at once', 422))).toEqual({
      text: 'At most 1000 projects at once. Narrow the scope or the filters.',
      canRetry: false,
    })
    expect(errorReason(null, new ResponseError('you have no access to it', 403))).toEqual({
      text: 'You have no access to it.',
      canRetry: true,
    })
  })

  test('what a page was refused is its reason, also while something else is away', () => {
    const refusal = new ResponseError('the server refused it', 422)
    expect(errorReason('unreachable', refusal).text).toStartWith('The server refused it.')
  })
})
