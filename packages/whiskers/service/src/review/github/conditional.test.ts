import { describe, expect, test } from 'bun:test'
import { askIfChanged } from './conditional'
import { MAX_KEPT_ANSWERS } from './constants'
import type { ConditionalHeaders } from './types'

/** GitHub with one list, which gets another tag whenever it changes. */
function listOf(names: string[]) {
  const seen: (string | undefined)[] = []
  const tag = () => `"${names.join()}"`
  return {
    seen,
    add: (name: string) => names.push(name),
    ask: async (headers: ConditionalHeaders) => {
      seen.push(headers['if-none-match'])
      if (headers['if-none-match'] === tag()) throw Object.assign(new Error(), { status: 304 })
      return { data: names.map((name) => ({ name, size: 9 })), headers: { etag: tag() } }
    },
  }
}
const names = (data: { name: string }[]) => data.map(({ name }) => name)

describe('a question asked over and over', () => {
  test('carries the tag of the last answer, and a 304 stands for that answer', async () => {
    const list = listOf(['ana'])
    expect(await askIfChanged('list', list.ask, names)).toEqual(['ana'])
    expect(await askIfChanged('list', list.ask, names)).toEqual(['ana'])
    list.add('ben')
    expect(await askIfChanged('list', list.ask, names)).toEqual(['ana', 'ben'])
    expect(await askIfChanged('list', list.ask, names)).toEqual(['ana', 'ben'])
    expect(list.seen).toEqual([undefined, '"ana"', '"ana"', '"ana,ben"'])
  })

  test('is asked plainly where GitHub tags nothing', async () => {
    const seen: ConditionalHeaders[] = []
    const ask = async (headers: ConditionalHeaders) => {
      seen.push(headers)
      return { data: [] }
    }
    await askIfChanged('untagged', ask, names)
    await askIfChanged('untagged', ask, names)
    expect(seen).toEqual([{}, {}])
  })

  test('passes on what GitHub refuses', async () => {
    const ask = async () => {
      throw Object.assign(new Error('gone'), { status: 404 })
    }
    await expect(askIfChanged('gone', ask, names)).rejects.toThrow('gone')
  })

  test('is forgotten first when it was not asked for the longest time', async () => {
    const old = listOf(['old'])
    const used = listOf(['used'])
    await askIfChanged('old', old.ask, names)
    await askIfChanged('used', used.ask, names)
    for (let at = 0; at < MAX_KEPT_ANSWERS - 1; at += 1) {
      await askIfChanged(`other-${at}`, listOf([String(at)]).ask, names)
      if (at === 10) await askIfChanged('used', used.ask, names)
    }
    await askIfChanged('old', old.ask, names)
    await askIfChanged('used', used.ask, names)
    expect(old.seen).toEqual([undefined, undefined])
    expect(used.seen.at(-1)).toBe('"used"')
  })
})
