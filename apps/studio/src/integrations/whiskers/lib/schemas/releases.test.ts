import { expect, test } from 'bun:test'
import { whiskersReleaseCommitSchema, whiskersSuspectCommitsSchema } from './releases'

const REVIEW = { id: 'r1', status: 'completed', verdict: 'approve' } as const

const commit = (review?: object) => ({
  sha: '9e1abc6d0f4b7a2e8c35d1f60b9a4e7c2d8f5b13',
  message: 'Read unit_amount from the price',
  authorName: 'Ines',
  authorLogin: null,
  authorAvatar: null,
  committedAt: '2026-12-24T12:00:00.000Z',
  prNumber: 412,
  ...(review && { review }),
})

test('a review in a state of tomorrow leaves its commit without a verdict, not the page empty', () => {
  const reviewOf = (review?: object) => whiskersReleaseCommitSchema.parse(commit(review)).review
  expect(reviewOf(REVIEW)).toEqual(REVIEW)
  expect(reviewOf()).toBeNull()
  expect(reviewOf({ ...REVIEW, status: 'waiting_for_human' })).toBeNull()
  expect(reviewOf({ ...REVIEW, verdict: 'abstain' })).toBeNull()

  const suspects = { version: '4.12.1', commitStatus: 'synced', repository: null }
  const commits = [commit({ ...REVIEW, status: 'waiting_for_human' })]
  expect(whiskersSuspectCommitsSchema.parse({ ...suspects, commits }).commits).toHaveLength(1)
})
