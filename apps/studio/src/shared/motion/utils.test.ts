import { describe, expect, test } from 'bun:test'
import { isMotionReduced, parseMotionPreference } from './utils'

describe('motion preference', () => {
  test('anything unknown reads as system', () => {
    expect(parseMotionPreference('reduce')).toBe('reduce')
    expect(parseMotionPreference('fast')).toBe('system')
    expect(parseMotionPreference(null)).toBe('system')
  })

  test('either the app or the OS can still the console', () => {
    expect(isMotionReduced('system', false)).toBe(false)
    expect(isMotionReduced('system', true)).toBe(true)
    expect(isMotionReduced('reduce', false)).toBe(true)
  })
})
