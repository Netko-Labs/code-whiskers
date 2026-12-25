import { expect, test } from 'bun:test'
import { repository } from '../review-fixtures'
import { pausedSlugsOf } from './utils'

test('a repository is paused under its name in any case, and none is while nobody knows', () => {
  const paused = repository({ owner: 'Acme', name: 'Infra', isWatched: false })
  expect([...pausedSlugsOf([repository(), paused])]).toEqual(['acme/infra'])
  expect(pausedSlugsOf(undefined).size).toBe(0)
})
