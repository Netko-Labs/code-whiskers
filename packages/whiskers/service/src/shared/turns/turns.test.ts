import { expect, test } from 'bun:test'
import { createTurns } from './turns'

test('work for one key is done in the order it was given, whatever becomes of each piece', async () => {
  const inTurn = createTurns()
  const slow = Promise.withResolvers<void>()
  const done: string[] = []
  const first = inTurn('a', async () => {
    await slow.promise
    done.push('a1')
    throw new Error('broke')
  })
  const second = inTurn('a', async () => {
    done.push('a2')
    return 2
  })
  await inTurn('b', async () => void done.push('b1'))
  expect(done).toEqual(['b1'])

  slow.resolve()
  await expect(first).rejects.toThrow('broke')
  expect(await second).toBe(2)
  await inTurn('a', async () => void done.push('a3'))
  expect(done).toEqual(['b1', 'a1', 'a2', 'a3'])
})
