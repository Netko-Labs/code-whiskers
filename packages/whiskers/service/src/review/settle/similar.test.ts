import { describe, expect, test } from 'bun:test'
import type { PriorClaim } from '../types'
import { closestTo, isNearby, isSameFinding } from './similar'

const finding = (file: string, line: number | null, title: string): PriorClaim => ({
  file,
  line,
  title,
})

const BARREL = 'packages/studio/service/src/utils/index.ts'

describe('isSameFinding', () => {
  test('a reworded title on the same file is the same finding', () => {
    expect(
      isSameFinding(finding(BARREL, 6, 'Tenant barrel re-exports the moved resolver module'), {
        file: BARREL,
        line: 6,
        title: 'The tenant barrel still exports the moved resolver',
      }),
    ).toBe(true)
  })

  test('a different problem in the same file is not', () => {
    expect(
      isSameFinding(finding(BARREL, 40, 'Missing await on cache invalidation'), {
        file: BARREL,
        line: 6,
        title: 'The tenant barrel still exports the moved resolver',
      }),
    ).toBe(false)
  })

  test('the same words in another file are not', () => {
    expect(
      isSameFinding(finding('other.ts', 6, 'The tenant barrel still exports the moved resolver'), {
        file: BARREL,
        line: 6,
        title: 'The tenant barrel still exports the moved resolver',
      }),
    ).toBe(false)
  })
})

test('what is on no line is near nothing', () => {
  expect(isNearby(finding(BARREL, 6, 'x'), finding(BARREL, 12, 'x'))).toBe(true)
  expect(isNearby(finding(BARREL, null, 'x'), finding(BARREL, 6, 'x'))).toBe(false)
})

describe('one sentence about two pieces of code', () => {
  const at = (title: string, line: number | null = null, file = 'src/people.ts') =>
    finding(file, line, title)

  test.each([
    ['Missing await on `saveUser`', 'Missing await on `saveOrder`'],
    ['SQL injection in searchUsers', 'SQL injection in searchOrders'],
    [
      '`deleteUser(id)` runs without a permission check',
      '`deleteTeam(id)` runs without a permission check',
    ],
    ['`People.remove` has no permission check', '`People.invite` has no permission check'],
    ['The MAX_ROWS limit is never applied', 'The MAX_BYTES limit is never applied'],
  ])('is two findings: %s / %s', (one, other) => {
    expect(isSameFinding(at(one), at(other))).toBe(false)
    expect(isSameFinding(at(one, 10), at(other, 12))).toBe(false)
    expect(isSameFinding(at(one, 10, 'src/shop/lib/a.ts'), at(other, 9, 'src/shop/lib/b.ts'))).toBe(
      false,
    )
  })

  test.each([
    [
      'Workspace temp dir leaks when openWorkspace throws',
      'Temp dir leaks when `openWorkspace` throws',
    ],
    ['The `cart` total skips an item', 'The cart `total` skips an item'],
    ['Missing await on `db.saveUser`', 'Missing await on `saveUser`'],
    ['`findUser` returns `null` for unknown ids', '`findUser` returns `undefined` for unknown ids'],
    ['Missing await on the last save', 'Missing await on the last `save` call'],
    [
      'The temp checkout of `openWorkspace` leaks when it throws',
      'The temp checkout leaks when `gitClone` throws halfway through',
    ],
  ])('is one finding in other words: %s / %s', (one, other) => {
    expect(isSameFinding(at(one), at(other))).toBe(true)
  })

  test('is one finding on the line it was on: a push renamed what it is about', () => {
    const [before, after] = ['`totalOf` drops the first item', '`sumOf` drops the first item']
    expect(isSameFinding(at(after, 11), at(before, 11))).toBe(true)
    expect(isSameFinding(at(after, 40), at(before, 11))).toBe(false)
  })
})

describe('isSameFinding across files', () => {
  const Todos = 'apps/studio/src/components/todos/todos-example'

  test('the same claim re-anchored on a sibling file is the same finding', () => {
    expect(
      isSameFinding(
        finding(
          `${Todos}/todos-example.tsx`,
          3,
          'Todos page depends on fields the hook no longer returns',
        ),
        {
          file: `${Todos}/lib/hooks/use-todos-example.ts`,
          line: 20,
          title: 'The todos page depends on fields the hook does not return',
        },
      ),
    ).toBe(true)
  })

  test('the same title in a different feature under a shared prefix is not', () => {
    expect(
      isSameFinding(
        finding(
          'apps/studio/src/components/chat/chat-example/chat-example.tsx',
          3,
          'Todos page depends on fields the hook does not return',
        ),
        {
          file: `${Todos}/todos-example.tsx`,
          line: 3,
          title: 'Todos page depends on fields the hook does not return',
        },
      ),
    ).toBe(false)
  })

  test('a file in the shared parent and one in a sibling feature folder are not one feature', () => {
    const title = 'Page depends on fields the hook does not return'
    expect(
      isSameFinding(finding('apps/studio/src/components/chat/chat-example.tsx', 3, title), {
        file: 'apps/studio/src/components/todos-example.tsx',
        line: 3,
        title,
      }),
    ).toBe(false)
  })

  test('two files in the same folder are one feature', () => {
    const title = 'Page depends on fields the hook does not return'
    expect(
      isSameFinding(finding(`${Todos}/lib/types.ts`, 3, title), {
        file: `${Todos}/lib/values.ts`,
        line: 9,
        title,
      }),
    ).toBe(true)
  })

  test('a similar title in an unrelated tree is not', () => {
    expect(
      isSameFinding(
        finding(
          'packages/api/src/hub.ts',
          3,
          'Todos page depends on fields the hook does not return',
        ),
        {
          file: `${Todos}/todos-example.tsx`,
          line: 3,
          title: 'Todos page depends on fields the hook does not return',
        },
      ),
    ).toBe(false)
  })
})

// Every verdict holds the findings of a pull request against each dismissal of its repository.
test('findings in unrelated files are told apart without reading their titles', () => {
  const unread = (file: string): PriorClaim => ({
    file,
    line: null,
    get title(): string {
      throw new Error('the title was read')
    },
  })
  expect(isSameFinding(unread(BARREL), unread('apps/studio/src/routes/index.tsx'))).toBe(false)
})

describe('closestTo', () => {
  const signIn = finding('a.ts', 10, 'Session token is logged on sign in')
  const signOut = finding('a.ts', 40, 'Session token is logged on sign out')
  const claimOf = (claim: PriorClaim) => claim

  test('picks the claim worded most like the finding, in its own file first', () => {
    const sibling = finding('src/auth/lib/b.ts', 40, 'Session token is logged on sign out')
    const own = finding('src/auth/lib/a.ts', 40, 'The session token is logged at sign out')
    expect(closestTo(signOut, [signIn, signOut], claimOf)).toBe(signOut)
    expect(closestTo({ ...sibling, file: own.file }, [sibling, own], claimOf)).toBe(own)
  })

  test('nothing alike is nothing', () => {
    expect(closestTo(finding('a.ts', 10, 'Missing index'), [signIn], claimOf)).toBeUndefined()
  })
})
