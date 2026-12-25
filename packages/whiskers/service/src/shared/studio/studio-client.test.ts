import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { fetchMemory } from '../../review'
import { dropStudioCache, readFromStudio } from './studio-client'

const configured = whiskersEnvConfig.app.internalToken

/** What studio answers from now on, by path, and the paths it was asked for. */
let answers: Record<string, unknown>
let asked: string[]

beforeEach(() => {
  whiskersEnvConfig.app.internalToken = 'internal-test-token'
  dropStudioCache('')
  answers = {}
  asked = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: URL) => {
    const path = url.pathname.replace('/api/internal/', '')
    asked.push(path)
    return Response.json(answers[path])
  }) as unknown as typeof fetch)
})
afterEach(() => {
  whiskersEnvConfig.app.internalToken = configured
  dropStudioCache('')
  mock.restore()
})

test('a note taught a moment ago is in the next review, whatever the last one was told', async () => {
  const note = { kind: 'rule', body: 'Money is counted in cents.', paths: [] }
  const read = () => fetchMemory('acme/shop', 'Cart totals', ['src/cart.ts'])
  answers.memory = []
  expect(await read()).toEqual([])
  answers.memory = [{ ...note, id: 'n1', isRepositoryNote: true, rank: 0 }]
  expect(await read()).toMatchObject([note])
})

test('the settings of the reviewer are asked for once a minute, not whenever they are needed', async () => {
  answers.reviewer = { provider: 'openrouter' }
  for (const _ of ['a review', 'an answer']) {
    expect(await readFromStudio<unknown>('reviewer', {}, null)).toMatchObject({
      value: { provider: 'openrouter' },
      isKnown: true,
    })
  }
  expect(asked).toEqual(['reviewer'])
})
