import { describe, expect, test } from 'bun:test'
import { limitsDraftFrom, lossOf, parseLimits } from './utils'

const origin = (value: number, fallback = value) => ({
  value,
  fallback,
  source: 'console',
  variable: null,
})

describe('parseLimits', () => {
  test('an empty field inherits instead of meaning zero', () => {
    const draft = { ...limitsDraftFrom(), errorRetentionDays: ' 30 ' }
    expect(parseLimits(draft)).toEqual({
      limits: { maxConcurrentReviews: null, errorRetentionDays: 30, telemetryRetentionDays: null },
      errors: {},
    })
  })

  test('each wrong field says what it takes', () => {
    const { limits, errors } = parseLimits({
      maxConcurrentReviews: '21',
      errorRetentionDays: '0',
      telemetryRetentionDays: 'a week',
    })
    expect(limits).toBeNull()
    expect(errors).toEqual({
      maxConcurrentReviews: 'A whole number from 1 to 20',
      errorRetentionDays: 'A whole number from 1 to 3,650',
      telemetryRetentionDays: 'A whole number from 1 to 3,650',
    })
  })
})

describe('lossOf', () => {
  const origins = {
    maxConcurrentReviews: origin(3),
    errorRetentionDays: origin(90),
    telemetryRetentionDays: origin(30, 7),
  }
  const inherit = {
    maxConcurrentReviews: null,
    errorRetentionDays: null,
    telemetryRetentionDays: null,
  }

  test('says what a shorter retention deletes', () => {
    const next = { ...inherit, errorRetentionDays: 1, telemetryRetentionDays: 30 }
    expect(lossOf(next, inherit, origins)).toBe(
      'Saving deletes errors older than 1 day within the hour. They do not come back.',
    )
  })

  test('clearing a field counts too: the fallback may be shorter than what is in force', () => {
    const saved = { ...inherit, telemetryRetentionDays: 30 }
    expect(lossOf(inherit, saved, origins)).toContain('deletes logs and traces older than 7 days')
  })

  test('longer, equal, fewer reviews at once and what nobody edited lose nothing', () => {
    const longer = { maxConcurrentReviews: 1, errorRetentionDays: 90, telemetryRetentionDays: 60 }
    expect(lossOf(longer, inherit, origins)).toBeNull()
    expect(lossOf(inherit, inherit, {})).toBeNull()
  })

  test('with the worker silent only a retention known to be longer is let through unsaid', () => {
    const saved = { ...inherit, errorRetentionDays: 30 }
    expect(lossOf({ ...inherit, errorRetentionDays: 60 }, saved, {})).toBeNull()
    expect(lossOf({ ...inherit, errorRetentionDays: 7 }, saved, {})).toStartWith('Saving deletes')
    expect(lossOf({ ...inherit, errorRetentionDays: 7 }, inherit, {})).toStartWith(
      'Saving may delete errors older than 7 days: Whiskers did not say',
    )
    expect(lossOf(inherit, saved, {})).toStartWith(
      'Saving may delete errors older than the default',
    )
  })
})
