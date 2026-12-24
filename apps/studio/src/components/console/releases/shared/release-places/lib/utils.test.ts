import { describe, expect, test } from 'bun:test'
import { nameList, placeEvidence, placesOf } from './utils'

const NOW = new Date('2026-10-06T12:00:00Z')
const twoHoursAgo = new Date('2026-10-06T10:00:00Z')
const place = (name: string, isCurrent: boolean, deployedAt: Date | null = null) => ({
  name,
  isCurrent,
  deployedAt,
})

describe('placesOf', () => {
  test('says where it is live before where it was', () => {
    const phrases = placesOf([
      place('production', false, twoHoursAgo),
      place('staging', true),
      place('canary', true),
    ])
    expect(phrases.map((phrase) => [phrase.text, phrase.isLive])).toEqual([
      ['Live in staging and canary', true],
      ['Was in production', false],
    ])
  })

  test('a release nothing deployed and no event names has no place', () => {
    expect(placesOf([])).toEqual([])
  })

  test('many places are counted, not listed', () => {
    expect(nameList(['a', 'b', 'c', 'd'])).toBe('a, b and 2 more')
    expect(nameList(['a', 'b'])).toBe('a and b')
  })
})

describe('placeEvidence', () => {
  test('says whether a deploy or only its events put it there', () => {
    expect(placeEvidence(place('production', true, twoHoursAgo), NOW)).toBe(
      'production: runs there now, deployed 2h ago',
    )
    expect(placeEvidence(place('staging', true), NOW)).toBe(
      'staging: runs there now, going by its events',
    )
    expect(placeEvidence(place('production', false, twoHoursAgo), NOW)).toBe(
      'production: deployed 2h ago, replaced since',
    )
    expect(placeEvidence(place('staging', false), NOW)).toContain('a newer release does now')
  })
})
