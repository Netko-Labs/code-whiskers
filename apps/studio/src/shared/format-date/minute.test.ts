import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { eachMinute } from './utils'

beforeEach(() => jest.useFakeTimers({ now: new Date('2026-12-24T12:00:20.000Z') }))
afterEach(() => jest.useRealTimers())

test('everybody is told on the full minute, whenever they started to listen', () => {
  const told: string[] = []
  const listen = (name: string) =>
    eachMinute((now) => told.push(`${name} ${now.toISOString().slice(11, 19)}`))

  const stopFirst = listen('sidebar')
  jest.advanceTimersByTime(25_000)
  const stopSecond = listen('inbox')
  jest.advanceTimersByTime(14_000)
  expect(told).toEqual([])
  jest.advanceTimersByTime(1_000)
  expect(told).toEqual(['sidebar 12:01:00', 'inbox 12:01:00'])

  stopFirst()
  jest.advanceTimersByTime(60_000)
  expect(told.slice(2)).toEqual(['inbox 12:02:00'])
  stopSecond()
  jest.advanceTimersByTime(120_000)
  expect(told).toHaveLength(3)
})
