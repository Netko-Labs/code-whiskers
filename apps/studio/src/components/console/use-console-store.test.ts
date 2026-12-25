import { beforeAll, expect, spyOn, test } from 'bun:test'
import { withWindow } from '@/shared/open-window'
import { READ_NEWS_STORAGE_KEY } from './lib'
import { useConsoleStore } from './use-console-store'

const kept = new Map<string, string>()
const localStorage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
}

withWindow()
beforeAll(() => void Object.assign(window, { localStorage }))

const { markRead, restoreRead } = useConsoleStore.getState()
const read = () => [...useConsoleStore.getState().readNews].sort()

test('what was read in another tab is read here too once this one is looked at again', () => {
  markRead(['regressed'])
  kept.set(READ_NEWS_STORAGE_KEY, JSON.stringify(['regressed', 'assigned']))
  restoreRead()
  expect(read()).toEqual(['assigned', 'regressed'])
})

test('where the browser keeps nothing, what was read stays read for this visit', () => {
  const refused = spyOn(localStorage, 'getItem').mockImplementation(() => {
    throw new Error('storage is refused')
  })
  restoreRead()
  refused.mockRestore()
  expect(read()).toEqual(['assigned', 'regressed'])
})
