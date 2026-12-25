import { describe, expect, test } from 'bun:test'
import { isLeftOut } from '../chunk'
import { decidingOn } from '../path-patterns'
import { isMovedIn, isOpenedNow, leftOutRemark } from './opened'
import { remarksOf } from './remarks'

const DATA = Array.from({ length: 7 }, (_, at) => `data/${at}.ts`)
const KEPT = 'data/kept/a.ts'
const FILES = [...DATA, KEPT, 'src/a.ts']
const SAID = 'Not reviewed, as set under Repositories in CodeWhiskers: '

/** What a review of these files says that went by this list. */
const told = (list: string[], files = FILES) =>
  leftOutRemark(
    files.filter((file) => isLeftOut(file, list)),
    decidingOn(files, list),
  )

describe('leftOutRemark', () => {
  test('names the files, and past the first five the patterns that took them in', () => {
    expect(told(['src/**', 'data/0.ts'])).toBe(`${SAID}\`data/0.ts\`, \`src/a.ts\`.`)
    expect(told(['data/**', '!data/kept/**', '!docs/**', '*.snap'])).toBe(
      `${SAID}\`data/0.ts\`, \`data/1.ts\`, \`data/2.ts\`, \`data/3.ts\`, \`data/4.ts\` and 2 more, by \`data/**\`, \`!data/kept/**\`.`,
    )
  })
})

describe('isOpenedNow', () => {
  const list = ['data/**', '!data/kept/**']
  const isOpened = (now: string[], then = list) => isOpenedNow([told(then)], FILES, now)

  test('a list that did not change opens nothing, nor does a file that joins it', () => {
    expect(isOpened(list)).toBe(false)
    expect(isOpened([...list, 'src/**'])).toBe(false)
    expect(isOpenedNow([], FILES, [])).toBe(false)
  })

  test('a file that is read now is news, named or not, and whatever took its place', () => {
    expect(told(list)).not.toContain('data/6.ts')
    for (const file of ['data/3.ts', 'data/6.ts']) {
      expect(isOpened([...list, `!${file}`])).toBe(true)
      expect(isOpened([...list, `!${file}`, 'src/**'])).toBe(true)
    }
    expect(isOpened(['src/**'])).toBe(true)
  })

  test('a pattern that cannot be told in the remark leaves nothing to go by', () => {
    const odd = ['data/**', '!data/kept/**', '!data/`*']
    expect(decidingOn([...FILES, 'data/`b.ts'], odd)).toEqual(odd)
    const remark = told(odd, [...FILES, 'data/`b.ts'])
    expect(remark).toEndWith(' and 2 more.')
    expect(isOpenedNow([remark], FILES, odd)).toBe(true)
  })

  test('no name of a file can pass for the end of the remark', () => {
    const files = ['data/ and 9 more, by .ts', ...FILES]
    expect(isOpenedNow([told(list, files)], files, list)).toBe(false)
    expect(isOpenedNow([told(list, files)], files, [...list, '!data/6.ts'])).toBe(true)
  })

  test('a file taken for build output counts as well once the list takes it back', () => {
    const takenForOutput = Array.from({ length: 5 }, (_, at) => `build/${at}.ts`)
    const gaps = { conventions: [], liveErrors: 0, isMemoryUnread: false, isDescriptionCut: false }
    const conversation = { threads: 0, comments: 0, isUnread: false }
    const before = remarksOf({ ...gaps, conversation, leftOut: [], leftOutBy: [], takenForOutput })
    const files = [...takenForOutput, 'src/a.ts']
    expect(isOpenedNow(before, files, [])).toBe(false)
    expect(isOpenedNow(before, files, ['!build/0.ts'])).toBe(true)
    expect(isOpenedNow(before, files, ['!build/4.ts'])).toBe(true)
  })
})

test('only a file of the pull request can be moved to where files are read', () => {
  const push = ['a', 'b'].map((name) => {
    const [from, to] = [`gen/${name}.ts`, `src/${name}.ts`]
    return `diff --git a/${from} b/${to}\nrename from ${from}\nrename to ${to}\n`
  })
  const isMoved = (files: string[], list = ['gen/**']) => isMovedIn(push.join(''), files, list)
  expect(isMoved(['src/b.ts', 'src/c.ts'])).toBe(true)
  expect(isMoved(['src/c.ts'])).toBe(false)
  expect(isMoved(['src/b.ts'], [])).toBe(false)
  expect(isMoved(['src/b.ts'], ['gen/**', 'src/**'])).toBe(false)
})
