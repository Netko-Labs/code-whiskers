import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import * as factory from '../../src/review/providers/factory'
import { tooLong } from '../support/diff'
import {
  addition,
  allDone,
  BASE,
  type FakePull,
  filesShown,
  found,
  github,
  grown,
  last,
  merged,
  model,
  openNow,
  readWith,
  rebased,
  said,
  useFakeWorld,
} from './support'

const ONE = 'src/one.ts'
const TWO = 'src/two.ts'
const LONG = 'src/big.ts'
const both = (one: number, two: number) => `${addition('one', one)}${addition('two', two)}`
const AGAIN = 'with 1 file read again that the base branch changed as well: `src/one.ts`.'

useFakeWorld()
afterEach(() => mock.restore())

describe('a change of more lines than GitHub shows a diff for', () => {
  test('has a file read again that a merge changed as well, and is known after a rebase', async () => {
    const pull = await readWith({ lines: 30_000, diff: both(10, 10) })
    await merged(pull, 'b', grown('one') + grown('else'), both(14, 10))
    await allDone()
    expect((await last())?.summary).toContain(AGAIN)
    await rebased(pull, 'c')
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [ONE]])
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
    expect(said(pull)).toEqual(['DISMISSED a', 'DISMISSED b', 'APPROVED c'])
  })

  test('is read from the list of its files, each time, where it is too much to compare', async () => {
    const pull = await readWith({ lines: 300_000, diff: both(10, 10) })
    await rebased(pull, 'b')
    await allDone()
    expect(filesShown()).toEqual([
      [ONE, TWO],
      [ONE, TWO],
    ])
    expect(github.calls.filter((call) => call.includes(`/compare/${BASE}`))).toEqual([])
  })
})

describe('a change with a file that is too long to read', () => {
  let pull: FakePull

  beforeEach(async () => {
    pull = await readWith({ diff: tooLong() + both(10, 10) })
    model.prompts.length = 0
  })

  test('has another one read again that a merge changed as well, and waits for a person', async () => {
    model.findings = [found('one', 14, { severity: 'low' })]
    await merged(pull, 'b', grown('one') + grown('else'), tooLong() + both(14, 10))
    await allDone()
    expect(filesShown()).toEqual([[ONE]])
    expect(await last()).toMatchObject({
      round: 1,
      loopVerdict: 'needs_human',
      unreadFiles: [LONG],
      summary: expect.stringContaining(AGAIN),
    })
    expect(await openNow()).toEqual([`low ${ONE}:14`])
    expect(said(pull).filter((verdict) => verdict.startsWith('APPROVED'))).toEqual([])
  })

  test('is not read a second time after a rebase, and goes on waiting', async () => {
    await rebased(pull, 'b')
    await allDone()
    expect(model.prompts).toEqual([])
    expect(await last()).toMatchObject({
      round: 1,
      loopVerdict: 'needs_human',
      unreadFiles: [LONG],
      summary: expect.stringContaining('The same change as in aaaaaaa.'),
    })
    expect(said(pull)).toEqual(['COMMENTED a'])
  })

  test('is read whole once that file fits', async () => {
    const { reviewProvider } = factory
    spyOn(factory, 'reviewProvider').mockImplementation(async () => ({
      ...(await reviewProvider()),
      chunkChars: 60_000,
    }))
    await rebased(pull, 'b')
    await allDone()
    expect(new Set(filesShown().flat())).toEqual(new Set([LONG, ONE, TWO]))
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve', unreadFiles: [] })
  })
})
