import { expect, test } from 'bun:test'
import { receivePullRequest } from '../../src/review'
import { allDone, eventOf, github, openPull, sha, useFakeWorld } from './support'

useFakeWorld()

test('what the bot blocked earlier is dismissed once it approves a push', async () => {
  const pull = openPull()
  github.reviews.push({ number: 1, commit: sha('0'), state: 'CHANGES_REQUESTED', body: '' })

  await receivePullRequest(eventOf(pull, 'opened'), 'push')
  await allDone()

  expect(github.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
})
