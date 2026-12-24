import { describe, expect, test } from 'bun:test'
import { NO_ANSWER } from './constants'
import { answerFrom } from './utils'

describe('answerFrom', () => {
  test('posts what the model said, and says so when it said nothing', () => {
    expect(answerFrom('  Line 12 races.\n', 'stop')).toBe('Line 12 races.')
    expect(answerFrom('Cut at the cap', 'length')).toBe('Cut at the cap')
    expect(answerFrom('   ', 'stop')).toBe(NO_ANSWER)
    expect(answerFrom('Half a', 'content-filter')).toBe(NO_ANSWER)
  })
})
