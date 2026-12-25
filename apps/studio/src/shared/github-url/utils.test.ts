import { expect, test } from 'bun:test'
import { blobUrl, commitUrl, pullRequestUrl, slugOf } from '.'

test('a review and a repository name the same place', () => {
  expect(slugOf({ owner: 'Acme', repo: 'web' })).toBe('Acme/web')
  expect(slugOf({ owner: 'Acme', name: 'web' })).toBe('Acme/web')
})

test('a file is found on GitHub whatever its name holds', () => {
  const root = 'https://github.com/Acme/web/blob/a1b2c3d'
  expect(blobUrl('Acme/web', 'a1b2c3d', 'src/C#/why?.cs', 4)).toBe(`${root}/src/C%23/why%3F.cs#L4`)
  expect(blobUrl('Acme/web', 'a1b2c3d', 'app/[id]/a b.tsx')).toBe(`${root}/app/%5Bid%5D/a%20b.tsx`)
})

test('a commit and a pull request lead to their own page', () => {
  expect(commitUrl('Acme/web', 'a1b2c3d')).toBe('https://github.com/Acme/web/commit/a1b2c3d')
  expect(pullRequestUrl('Acme/web', 7)).toBe('https://github.com/Acme/web/pull/7')
})
