import { describe, expect, test } from 'bun:test'
import { TOAST_LONG_DURATION_MS } from '../../lib'
import { READING_MS } from './constants'
import { firstSeen, isTooSoon, seenNow, unchangedNote } from './utils'

const ISSUE = { id: 'issue-1', name: 'TypeError', standing: 'reopened' }
const RESOLVED = { ...ISSUE, standing: 'resolved' }
const CHANGED_AT = 5000

describe('a press right after the button changed', () => {
  test('does not count when somebody else changed it, until there was time to read it', () => {
    const seen = seenNow(firstSeen(ISSUE), RESOLVED, CHANGED_AT)
    expect(isTooSoon(seen, CHANGED_AT + 40)).toBe(true)
    expect(isTooSoon(seen, CHANGED_AT + READING_MS)).toBe(false)
  })

  describe('after the reader decided', () => {
    const decided = { ...firstSeen(ISSUE), decided: { at: CHANGED_AT, from: ISSUE.standing } }
    const seen = seenNow(decided, RESOLVED, CHANGED_AT + 1)

    test('counts: they know what the button says now', () => {
      expect(isTooSoon(seen, CHANGED_AT + 40)).toBe(false)
    })

    test('counts after their Undo as well, and once the server refused', () => {
      const back = seenNow(seen, ISSUE, CHANGED_AT + 400)
      expect(isTooSoon(back, CHANGED_AT + 440)).toBe(false)
      const again = seenNow(back, RESOLVED, CHANGED_AT + 800)
      expect(isTooSoon(again, CHANGED_AT + 840)).toBe(false)
    })

    test('does not count when somebody else decided otherwise, or came back to it later', () => {
      const archived = seenNow(seen, { ...ISSUE, standing: 'archived' }, CHANGED_AT + 100)
      expect(isTooSoon(archived, CHANGED_AT + 140)).toBe(true)
      const reopened = seenNow(seen, ISSUE, CHANGED_AT + TOAST_LONG_DURATION_MS)
      expect(isTooSoon(reopened, CHANGED_AT + TOAST_LONG_DURATION_MS + 40)).toBe(true)
    })
  })

  test('counts on another item, however it stands, and on one nobody touched', () => {
    const next = seenNow(firstSeen(ISSUE), { id: 'issue-2', standing: 'archived' }, CHANGED_AT)
    expect(isTooSoon(next, CHANGED_AT)).toBe(false)
    expect(isTooSoon(seenNow(firstSeen(ISSUE), ISSUE, CHANGED_AT), CHANGED_AT)).toBe(false)
  })

  test('says what happened instead', () => {
    expect(unchangedNote(RESOLVED)).toBe('TypeError was not changed: it was resolved a moment ago.')
  })
})
