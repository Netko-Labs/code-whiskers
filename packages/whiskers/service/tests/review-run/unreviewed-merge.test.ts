import { describe, expect, test } from 'bun:test'
import {
  addition,
  allDone,
  checkOf,
  filesShown,
  grown,
  last,
  merged,
  movedDown,
  readWith,
  said,
  sha,
  studio,
  useFakeWorld,
} from './support'

useFakeWorld()

const ONE = 'src/one.ts'
const TABLE = 'src/table.ts'
const NAMED = `Not reviewed, as set under Repositories in CodeWhiskers: \`${TABLE}\`.`
/** A file of the change, and a table beside it, each at its line of what the base branch has by now. */
const both = (one: number, table: number) => `${addition('one', one)}${addition('table', table)}`

describe('a change with a file that nobody reviews, once the base branch is merged into it', () => {
  test('is the same where the base branch changed only that file, and still names it', async () => {
    studio.list(TABLE)
    const pull = await readWith({ diff: both(10, 10) })
    await merged(pull, 'b', grown('table') + grown('else'), both(10, 14))
    await allDone()
    expect(filesShown()).toEqual([[ONE]])
    expect((await last())?.summary).toStartWith('The same change as in aaaaaaa, so it was not read')
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
    expect((await last())?.remarks).toContain(NAMED)
    expect(checkOf(sha('b'))?.output?.summary).toContain(NAMED)
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED b'])
  })

  test('has only the other file read again where the base branch changed both', async () => {
    studio.list(TABLE)
    const pull = await readWith({ diff: both(10, 10) })
    await merged(pull, 'b', grown('one') + grown('table'), both(14, 14))
    await allDone()
    expect(filesShown()).toEqual([[ONE], [ONE]])
    expect((await last())?.summary).toContain(
      `with 1 file read again that the base branch changed as well: \`${ONE}\`.`,
    )
    expect((await last())?.remarks).toContain(NAMED)
  })

  test('is read whole once that file is off the list, though the author pushed nothing', async () => {
    studio.list(TABLE)
    const pull = await readWith({ diff: both(10, 10) })
    studio.list()
    await merged(pull, 'b', grown('else'))
    await allDone()
    expect(filesShown()).toEqual([[ONE], [ONE, TABLE]])
    expect(await last()).toMatchObject({ diffScope: 'full', round: 2 })
    expect((await last())?.remarks).not.toContain(NAMED)
  })

  test('is read whole where the base branch moved a file that was skipped to where files are read', async () => {
    const [skipped, moved] = ['vendor/table.ts', TABLE]
    const pull = await readWith({ diff: both(10, 10).replaceAll(TABLE, skipped) })
    expect(filesShown()).toEqual([[ONE]])
    await merged(pull, 'b', movedDown(skipped, moved), both(10, 14))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[ONE, TABLE]])
    expect(await last()).toMatchObject({ diffScope: 'full' })
  })
})
