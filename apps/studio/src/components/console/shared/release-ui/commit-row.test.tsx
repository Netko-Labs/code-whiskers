import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { WhiskersReleaseCommit } from '@/integrations/whiskers'
import { CommitRow } from './commit-row'

const SHA = '9e1abc6d0f4b7a2e8c35d1f60b9a4e7c2d8f5b13'

const COMMIT: WhiskersReleaseCommit = {
  sha: SHA,
  message: 'Read unit_amount from the price',
  authorName: 'Ines',
  authorLogin: null,
  authorAvatar: null,
  committedAt: new Date('2026-12-24T12:00:00Z'),
  prNumber: null,
  files: [],
  review: null,
  suspectIssueIds: [],
}

/** What a list of that width shows: the classes hide the rest there, for a screen reader too. */
const shownIn = (row: string, width: 'narrow' | 'wide') =>
  [...row.matchAll(/<span class="([^"]*)">(?:<span[^>]*>)?9e1abc6</g)].filter(
    ([, classes = '']) =>
      !classes.includes(width === 'narrow' ? '@max-2xl/list:hidden' : '@min-2xl/list:hidden'),
  ).length

test('a commit shows its sha once at every width, also in a project without a repository', () => {
  const row = renderToStaticMarkup(<CommitRow commit={COMMIT} repository={null} />)
  expect(shownIn(row, 'narrow')).toBe(1)
  expect(shownIn(row, 'wide')).toBe(1)
})
