import { describe, expect, test } from 'bun:test'
import {
  addition,
  allDone,
  checkOf,
  filesShown,
  last,
  readWith,
  rebased,
  said,
  sha,
  studio,
  useFakeWorld,
} from './support'

useFakeWorld()

/** A file of the change, and a table beside it whose line stands `at` lines down. */
const withTable = (at: number) => `${addition('one', 10)}${addition('table', at)}`
const TABLE = 'src/table.ts'
const NAMED = `Not reviewed, as set under Repositories in CodeWhiskers: \`${TABLE}\`.`

describe('a rebased change with a file that nobody reviews', () => {
  test('is the same where only that file moved, and still names it', async () => {
    studio.list(TABLE)
    const pull = await readWith({ diff: withTable(10) })
    await rebased(pull, 'b', withTable(90))
    await allDone()
    expect(filesShown()).toEqual([['src/one.ts']])
    expect((await last())?.summary).toStartWith('The same change as in aaaaaaa, so it was not read')
    expect((await last())?.remarks).toContain(NAMED)
    expect(checkOf(sha('b'))?.output?.summary).toContain(NAMED)
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED b'])
  })

  test('is read whole once that file is off the list, though nothing in it changed', async () => {
    studio.list(TABLE)
    const pull = await readWith({ diff: withTable(10) })
    studio.list()
    await rebased(pull, 'b')
    await allDone()
    expect(filesShown()).toEqual([['src/one.ts'], ['src/one.ts', TABLE]])
    expect(await last()).toMatchObject({ diffScope: 'full', round: 2 })
    expect((await last())?.remarks).not.toContain(NAMED)
  })

  test('passes on that nobody read it, and the file is read with the next push all the same', async () => {
    studio.list(TABLE)
    const pull = await readWith({ diff: withTable(10) })
    await rebased(pull, 'b')
    await allDone()
    studio.list()
    await rebased(pull, 'c')
    await allDone()
    expect(filesShown().at(-1)).toEqual(['src/one.ts', TABLE])
  })
})
