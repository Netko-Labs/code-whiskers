import { beforeAll, describe, expect, test } from 'bun:test'
import { runAsApp } from './support/app-process'

const WORKER_LIMIT_MS = 20_000
let told: Record<string, unknown>

beforeAll(async () => {
  told = await runAsApp('renamed-repository.ts')
}, WORKER_LIMIT_MS)

describe('a repository asked for by a name it had before', () => {
  test('answers, though GitHub finds no installation under that name', () => {
    expect(told.today).toMatchObject({ answer: 'shop-1' })
    expect(told.before).toMatchObject({ answer: 'shop-2' })
  })

  test('is handed to a reviewer that reads files, with a token for it alone', () => {
    expect(told.token).toBe('only the shop')
  })

  test('is looked up once', () => {
    expect(told.beforeAgain).toEqual({ answer: 'shop-3', requests: 1 })
  })
})

describe('GitHub shows no pull request', () => {
  test('of a repository the App was not let into, though its installation can see it', () => {
    expect(told.withoutTheApp).toMatchObject({ answer: 404 })
  })

  test('of one that is gone, or of an account without the App', () => {
    expect(told.gone).toMatchObject({ answer: 404 })
    expect(told.elsewhere).toMatchObject({ answer: 404 })
  })
})
