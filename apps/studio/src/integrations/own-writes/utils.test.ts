import { afterEach, describe, expect, jest, test } from 'bun:test'
import { passTime } from '@/shared/pass-time'
import { WRITE_PATIENCE_MS } from './constants'
import { isBeingWritten, ownWrite, readPastOwnWrites } from './utils'

/** A server that keeps one list, answers a read with what it held when asked, and takes its time. */
function serverHolding(...rows: string[]) {
  const held = new Set(rows)
  const answers: (() => void)[] = []
  let reads = 0
  return {
    reads: () => reads,
    read: () => {
      reads += 1
      const now = [...held]
      return new Promise<string[]>((resolve) => answers.push(() => resolve(now)))
    },
    remove: (row: string) =>
      new Promise<void>((resolve) =>
        answers.push(() => {
          held.delete(row)
          resolve()
        }),
      ),
    answerNext: async () => {
      answers.shift()?.()
      await Bun.sleep(0)
    },
  }
}

afterEach(() => {
  jest.useRealTimers()
})

describe('ownWrite', () => {
  /** A write that lands, or fails, when the test says so. */
  function writeAbout(sent: string[], name: string, ...about: string[]) {
    const { promise, resolve, reject } = Promise.withResolvers<void>()
    const answer = ownWrite(about, () => {
      sent.push(name)
      return promise
    })
    return { answer, resolve, reject }
  }

  test('a second change to the same thing goes out once the first is through', async () => {
    const sent: string[] = []
    const done = writeAbout(sent, 'done', 'a', 'b')
    const undo = writeAbout(sent, 'undo', 'b')
    const other = writeAbout(sent, 'other', 'c')
    expect(sent).toEqual(['done', 'other'])
    done.reject(new Error('refused'))
    await expect(done.answer).rejects.toThrow('refused')
    expect(isBeingWritten('a')).toBe(false)
    expect(isBeingWritten('b')).toBe(true)
    await Bun.sleep(0)
    expect(sent).toEqual(['done', 'other', 'undo'])
    undo.resolve()
    other.resolve()
    await Promise.all([undo.answer, other.answer])
    expect(isBeingWritten('b')).toBe(false)
  })

  test('one that never comes back does not hold the next up for good', async () => {
    jest.useFakeTimers()
    const sent: string[] = []
    const stuck = writeAbout(sent, 'stuck', 'a')
    const next = writeAbout(sent, 'next', 'a')
    await passTime(WRITE_PATIENCE_MS - 1)
    expect(sent).toEqual(['stuck'])
    await passTime(1)
    expect(sent).toEqual(['stuck', 'next'])
    stuck.resolve()
    next.resolve()
    await Promise.all([stuck.answer, next.answer])
  })
})

describe('readPastOwnWrites', () => {
  test('a list asked for before a decision landed does not bring the item back', async () => {
    const server = serverHolding('a', 'b')
    const list = readPastOwnWrites(server.read)
    const write = ownWrite(['b'], () => server.remove('b'))
    await server.answerNext()
    await server.answerNext()
    await write
    await server.answerNext()
    expect(await list).toEqual(['a'])
  })

  test('a list asked for while a decision is on its way waits for it', async () => {
    const server = serverHolding('a', 'b')
    const write = ownWrite(['b'], () => server.remove('b'))
    const list = readPastOwnWrites(server.read)
    await Bun.sleep(0)
    expect(server.reads()).toBe(0)
    await server.answerNext()
    await write
    await Bun.sleep(0)
    await server.answerNext()
    expect(await list).toEqual(['a'])
    expect(server.reads()).toBe(1)
  })

  test('nothing is asked twice while nobody decides anything', async () => {
    const server = serverHolding('a')
    const list = readPastOwnWrites(server.read)
    await server.answerNext()
    expect(await list).toEqual(['a'])
    expect(server.reads()).toBe(1)
  })

  test('a decision that was refused stops holding the list up', async () => {
    const server = serverHolding('a')
    const write = ownWrite(['a'], () => Promise.reject(new Error('refused')))
    const list = readPastOwnWrites(server.read)
    await expect(write).rejects.toThrow('refused')
    await Bun.sleep(0)
    await server.answerNext()
    expect(await list).toEqual(['a'])
  })

  test('a write that never comes back does not freeze the page', async () => {
    jest.useFakeTimers()
    const stuck = Promise.withResolvers<void>()
    const write = ownWrite(['a'], () => stuck.promise)
    let shown: string[] | undefined
    void readPastOwnWrites(async () => ['a']).then((rows) => {
      shown = rows
    })
    await passTime(WRITE_PATIENCE_MS - 1)
    expect(shown).toBeUndefined()
    await passTime(1)
    expect(shown).toEqual(['a'])
    stuck.resolve()
    await write
  })
})
