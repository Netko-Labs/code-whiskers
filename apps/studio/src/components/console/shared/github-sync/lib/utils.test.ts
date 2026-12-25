import { expect, test } from 'bun:test'
import { syncMessage } from './utils'

test('a sync counts with the right plural, or says why nothing synced', () => {
  expect(syncMessage({ organizations: 1, repositories: 1, waiting: [] })).toBe(
    'GitHub lists 1 account and 1 repository for you',
  )
  expect(syncMessage({ organizations: 2, repositories: 30, waiting: [] })).toBe(
    'GitHub lists 2 accounts and 30 repositories for you',
  )
  expect(
    syncMessage({ organizations: 0, repositories: 0, waiting: [], skipped: 'no-github-account' }),
  ).toBe('Not synced: GitHub no longer knows this sign-in. Sign out and sign in again.')
})
