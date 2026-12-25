import { afterEach, beforeEach, expect, setSystemTime, test } from 'bun:test'
import { MAX_TOUCHED_KEYS } from './constants'
import { createTouch } from './touch'

const EVERY_MS = 60_000

let written: string[]
const write = (what: string) => async (now: Date) => {
  written.push(`${what} ${now.getTime()}`)
}

beforeEach(() => {
  written = []
  setSystemTime(0)
})
afterEach(() => setSystemTime())

test('a key is written at once, and then no more than once in the interval', () => {
  const touch = createTouch(EVERY_MS)
  touch('a', write('a'))
  setSystemTime(EVERY_MS - 1)
  touch('a', write('a'))
  touch('b', write('b'))
  setSystemTime(EVERY_MS)
  touch('a', write('a'))
  expect(written).toEqual(['a 0', `b ${EVERY_MS - 1}`, `a ${EVERY_MS}`])
})

test('a write that failed does not hold back the next one', async () => {
  const touch = createTouch(EVERY_MS)
  touch('a', () => Promise.reject(new Error('the database is away')))
  await Promise.resolve()
  touch('a', write('a'))
  expect(written).toEqual(['a 0'])
})

test('it starts over rather than remember more keys than it has room for', () => {
  const touch = createTouch(EVERY_MS)
  touch('a', write('a'))
  for (let key = 1; key < MAX_TOUCHED_KEYS; key += 1) touch(`${key}`, async () => {})
  touch('a', write('a'))
  expect(written).toEqual(['a 0'])
  touch('one more', write('one more'))
  touch('a', write('a'))
  expect(written).toEqual(['a 0', 'one more 0', 'a 0'])
})
