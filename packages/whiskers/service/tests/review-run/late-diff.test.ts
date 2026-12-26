import { beforeEach, describe, expect, test } from 'bun:test'
import {
  addition,
  allDone,
  during,
  type FakePull,
  filesShown,
  found,
  github,
  grown,
  last,
  merged,
  model,
  openNow,
  pushed,
  readWith,
  rebased,
  refuse,
  said,
  sha,
  useFakeWorld,
} from './support'

const ONE = 'src/one.ts'
const TWO = 'src/two.ts'
const both = (one: number, two: number) => `${addition('one', one)}${addition('two', two)}`

useFakeWorld()

describe('while GitHub still shows what a pull request changed before the last push', () => {
  let pull: FakePull

  beforeEach(async () => {
    pull = await readWith({ diff: both(10, 10) })
  })
  const isLate = (diff: string) =>
    during(/GET .*\/compare\/0{40}/, async () => {
      pull.diff = diff
    })

  test('a file that the author adds is read, and not taken for the base branch’s', async () => {
    const three = addition('three', 10)
    model.findings = [found('three', 10)]
    isLate(both(10, 10) + three)
    await merged(pull, 'b', three + grown('else'))
    await allDone()
    expect(filesShown().slice(1)).toEqual([['src/three.ts']])
    expect(await last()).toMatchObject({ round: 2, verdict: 'request_changes' })
    expect(await openNow()).toEqual(['high src/three.ts:10'])
    expect(said(pull)).toEqual(['DISMISSED a', 'CHANGES_REQUESTED b'])
  })

  test('a file that a merge brings another version of is read again, once', async () => {
    isLate(both(14, 10))
    await merged(pull, 'b', grown('one'))
    await allDone()
    await merged(pull, 'c', grown('else'))
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [ONE]])
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
  })

  test('a rebase is read for what it changes by now, and known again by that', async () => {
    isLate(addition('two', 12).replace('0.1', '0.2'))
    await rebased(pull, 'b')
    await allDone()
    await rebased(pull, 'c')
    await allDone()
    expect(filesShown()).toEqual([[ONE, TWO], [TWO]])
    expect(await last()).toMatchObject({ round: 2, verdict: 'approve' })
  })
})

describe('when GitHub does not compare a commit with its base branch', () => {
  let pull: FakePull

  beforeEach(async () => {
    pull = await readWith({ diff: both(10, 10) })
  })
  const isRefused = (times = 1) => refuse(/GET .*\/compare\/0{40}/, 404, times)

  test('the file that a merge changed as well is read again by the other diff, and once', async () => {
    isRefused()
    await merged(pull, 'b', grown('one') + grown('else'), both(14, 10))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[ONE]])
    expect((await last())?.summary).toContain(
      'with 1 file read again that the base branch changed as well: `src/one.ts`.',
    )
    await merged(pull, 'c', grown('two'), both(14, 14))
    await allDone()
    expect(filesShown().slice(2)).toEqual([[TWO]])
    expect(await last()).toMatchObject({ round: 1, verdict: 'approve' })
  })

  test('a push of docs that passes leaves it known what the next merge changes', async () => {
    isRefused()
    github.changedFiles = ['README.md']
    await pushed(pull, sha('b'))
    await allDone()
    expect(await last()).toMatchObject({ diffScope: 'docs', verdict: 'approve' })
    github.changedFiles = ['src/one.ts']
    await merged(pull, 'c', grown('one'), both(14, 10))
    await allDone()
    expect(filesShown().slice(1)).toEqual([[ONE]])
  })

  test('nobody knows the change again, and each rebase has all of it read until GitHub does', async () => {
    isRefused(2)
    for (const letter of 'bcde') {
      await rebased(pull, letter)
      await allDone()
    }
    expect(filesShown().slice(1)).toEqual([
      [ONE, TWO],
      [ONE, TWO],
      [ONE, TWO],
    ])
    expect((await last())?.summary).toStartWith('The same change as in ddddddd, so it was not read')
  })
})
