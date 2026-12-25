import { describe, expect, test } from 'bun:test'
import { limitsDraftFrom, lossOf, parseLimits } from './utils'

const INHERIT = {
  maxConcurrentReviews: null,
  errorRetentionDays: null,
  telemetryRetentionDays: null,
  ingestErrorsPerMinute: null,
  ingestTelemetryPerMinute: null,
}

const origin = (value: number, fallback = value) => ({
  value,
  fallback,
  source: 'console',
  variable: null,
})

describe('parseLimits', () => {
  test('an empty field inherits instead of meaning zero', () => {
    const draft = {
      ...limitsDraftFrom({ ingestErrorsPerMinute: 1_200 }),
      errorRetentionDays: ' 30 ',
    }
    expect(parseLimits(draft)).toEqual({
      limits: { ...INHERIT, errorRetentionDays: 30, ingestErrorsPerMinute: 1_200 },
      errors: {},
    })
  })

  test('each wrong field says what it takes', () => {
    const { limits, errors } = parseLimits({
      maxConcurrentReviews: '21',
      errorRetentionDays: '0',
      telemetryRetentionDays: 'a week',
      ingestErrorsPerMinute: '-1',
      ingestTelemetryPerMinute: '10000001',
    })
    expect(limits).toBeNull()
    expect(errors).toEqual({
      maxConcurrentReviews: 'A whole number from 1 to 20',
      errorRetentionDays: 'A whole number from 1 to 3,650',
      telemetryRetentionDays: 'A whole number from 1 to 3,650',
      ingestErrorsPerMinute: 'A whole number from 1 to 10,000,000',
      ingestTelemetryPerMinute: 'A whole number from 1 to 10,000,000',
    })
  })
})

describe('lossOf', () => {
  const origins = {
    maxConcurrentReviews: origin(3),
    errorRetentionDays: origin(90),
    telemetryRetentionDays: origin(30, 7),
  }
  test('says what a shorter retention deletes', () => {
    const next = { ...INHERIT, errorRetentionDays: 1, telemetryRetentionDays: 30 }
    expect(lossOf(next, INHERIT, origins)).toBe(
      'Saving deletes errors older than 1 day within the hour. They do not come back.',
    )
  })

  test('clearing a field counts too: the fallback may be shorter than what is in force', () => {
    const saved = { ...INHERIT, telemetryRetentionDays: 30 }
    expect(lossOf(INHERIT, saved, origins)).toContain('deletes logs and traces older than 7 days')
  })

  test('longer, equal, a lower limit of another kind and what nobody edited lose nothing', () => {
    const longer = {
      maxConcurrentReviews: 1,
      errorRetentionDays: 90,
      telemetryRetentionDays: 60,
      ingestErrorsPerMinute: 1,
      ingestTelemetryPerMinute: 1,
    }
    expect(lossOf(longer, INHERIT, origins)).toBeNull()
    expect(lossOf(INHERIT, INHERIT, {})).toBeNull()
  })

  test('with the worker silent only a retention known to be longer is let through unsaid', () => {
    const saved = { ...INHERIT, errorRetentionDays: 30 }
    expect(lossOf({ ...INHERIT, errorRetentionDays: 60 }, saved, {})).toBeNull()
    expect(lossOf({ ...INHERIT, errorRetentionDays: 7 }, saved, {})).toStartWith('Saving deletes')
    expect(lossOf({ ...INHERIT, errorRetentionDays: 7 }, INHERIT, {})).toStartWith(
      'Saving may delete errors older than 7 days: Whiskers did not say',
    )
    expect(lossOf(INHERIT, saved, {})).toStartWith(
      'Saving may delete errors older than the default',
    )
  })
})
