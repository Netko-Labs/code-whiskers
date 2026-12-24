import { describe, expect, test } from 'bun:test'
import { createJumpReader } from './utils'

const press = (key: string, timeStamp: number) => ({ key, timeStamp })

describe('createJumpReader', () => {
  test('g and the key after it are a jump, the next one is the page’s again', () => {
    const jumpPartOf = createJumpReader(1_000)
    expect(jumpPartOf(press('g', 100))).toBe('start')
    expect(jumpPartOf(press('e', 400))).toBe('target')
    expect(jumpPartOf(press('e', 500))).toBeNull()
  })

  test('a key pressed as soon as the page has loaded is no jump', () => {
    expect(createJumpReader(1_000)(press('s', 40))).toBeNull()
  })

  test('a g pressed long ago no longer claims a key', () => {
    const jumpPartOf = createJumpReader(1_000)
    jumpPartOf(press('g', 0))
    expect(jumpPartOf(press('e', 1_000))).toBeNull()
  })

  test('a second g starts over', () => {
    const jumpPartOf = createJumpReader(1_000)
    jumpPartOf(press('g', 0))
    expect(jumpPartOf(press('g', 900))).toBe('start')
    expect(jumpPartOf(press('s', 1_500))).toBe('target')
  })
})
