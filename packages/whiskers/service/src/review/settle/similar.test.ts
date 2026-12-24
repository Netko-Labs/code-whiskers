import { describe, expect, test } from 'bun:test'
import type { PriorClaim } from '../types'
import { closestTo, isSameFinding } from './similar'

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
