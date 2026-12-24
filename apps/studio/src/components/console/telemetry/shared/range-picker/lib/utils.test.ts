import { describe, expect, test } from 'bun:test'
import { readDraft, toFieldValue } from './utils'

const NOW = new Date(2026, 11, 23, 12, 0).getTime()
const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).getTime()

describe('a custom range', () => {
  test('is read on the clock it was typed in', () => {
    const draft = { from: toFieldValue(at(20, 9)), to: toFieldValue(at(20, 17)) }
    expect(draft.from).toBe('2026-12-20T09:00')
    expect(readDraft(draft, 7, NOW)).toEqual({ from: at(20, 9), to: at(20, 17) })
  })

  test('names the one thing that is wrong with it', () => {
    const range = (from: number, to: number) => ({ from: toFieldValue(from), to: toFieldValue(to) })
    expect(readDraft({ from: '', to: '' }, 7, NOW)).toEqual({ error: 'Pick a start and an end' })
    expect(readDraft(range(at(21, 9), at(20, 9)), 7, NOW)).toEqual({
      error: 'The start has to come before the end',
    })
    expect(readDraft(range(at(25, 9), at(26, 9)), 7, NOW)).toEqual({
      error: 'That has not happened yet',
    })
    expect(readDraft(range(at(1, 9), at(2, 9)), 7, NOW)).toEqual({
      error: 'Nothing from before Dec 16 is kept',
    })
  })

  test('may start before the oldest line that is kept, as long as it ends after it', () => {
    const draft = { from: toFieldValue(at(1, 9)), to: toFieldValue(at(20, 9)) }
    expect(readDraft(draft, 7, NOW)).toEqual({ from: at(1, 9), to: at(20, 9) })
  })
})
