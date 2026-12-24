import { describe, expect, test } from 'bun:test'
import { TELEMETRY_LEVELS } from '@/integrations/whiskers'
import { bandsOf, levelBandOf, levelInk, toggledBand } from './utils'

describe('level bands', () => {
  test('every spelling an app sends lands in a band, an unknown one in the quiet middle', () => {
    expect(
      ['FATAL', 'error', 'WARNING', 'warn', 'Info', 'TRACE', 'notice'].map(levelBandOf),
    ).toEqual(['error', 'error', 'warn', 'warn', 'info', 'debug', 'info'])
  })

  test('only warnings and errors are colored', () => {
    expect(levelInk('ERROR')).toContain('error')
    expect(levelInk('warn')).toContain('warning')
    expect(levelInk('info')).toBe(levelInk('debug'))
  })
})

describe('filtering by a band', () => {
  test('a band switches both of its levels, the same set always in the same order', () => {
    expect(toggledBand([], 'error')).toEqual(['fatal', 'error'])
    expect(toggledBand(['warn'], 'error')).toEqual(['fatal', 'error', 'warn'])
    expect(toggledBand(['fatal', 'error', 'warn'], 'error')).toEqual(['warn'])
  })

  test('half a band becomes whole before it goes away', () => {
    expect(toggledBand(['fatal'], 'error')).toEqual(['fatal', 'error'])
  })

  test('all four bands are no filter', () => {
    const three = TELEMETRY_LEVELS.filter((level) => level !== 'info')
    expect(toggledBand(three, 'info')).toEqual([])
  })

  test('a filter that splits a band says so, because its other half is not shown', () => {
    expect(bandsOf(['fatal', 'error', 'warn'])).toEqual({ bands: ['error', 'warn'], isWhole: true })
    expect(bandsOf(['fatal'])).toEqual({ bands: ['error'], isWhole: false })
    expect(bandsOf([])).toEqual({ bands: [], isWhole: true })
  })
})
