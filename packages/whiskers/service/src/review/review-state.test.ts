import { describe, expect, test } from 'bun:test'
import { standingAmong } from './review-state'

describe('the verdict GitHub counts as the bot’s', () => {
  test('is none once a ruleset dismissed the approval on push', () => {
    expect(standingAmong(['APPROVED', 'DISMISSED'])).toBeUndefined()
    expect(standingAmong([])).toBeUndefined()
  })

  test('is not touched by its replies in threads', () => {
    expect(standingAmong(['APPROVED', 'COMMENTED', 'COMMENTED'])).toBe('approve')
  })

  test('is the last one', () => {
    expect(standingAmong(['APPROVED', 'CHANGES_REQUESTED'])).toBe('request_changes')
  })
})
