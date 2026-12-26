import { beforeEach, describe, expect, test } from 'bun:test'
import { getPullRequestReviews } from '../../src/queries'
import { receivePullRequest } from '../../src/review'
import {
  allDone,
  allPulls,
  allReviews,
  change,
  checkOf,
  eventOf,
  type FakePull,
  github,
  last,
  model,
  modelAsked,
  opened,
  openPull,
  pushed,
  readinessOf,
  readPull,
  sha,
  statuses,
  useFakeWorld,
} from './support'

const OTHER_NAME = { owner: 'acme', repo: 'store' }

useFakeWorld()

let known: FakePull
beforeEach(async () => {
  known = openPull()
  await readPull(known, 'Rounds twice')
})

/** GitHub has another repository under the name now, and its pull request has the same number. */
function openInItsPlace(): FakePull {
  github.pulls.length = 0
  return openPull({ repositoryId: 901, title: 'Begin anew', head: sha('d') })
}

describe('a new repository under the name of one that was reviewed', () => {
  test('begins with its own first round, whatever is open in the other', async () => {
    const pull = openInItsPlace()
    await readPull(pull)
    expect(await allReviews()).toMatchObject([
      { repositoryId: 900, loopVerdict: 'needs_changes' },
      { repositoryId: 901, loopVerdict: 'mergeable', round: 1, diffScope: 'full' },
    ])
    expect(model.questions).toEqual([])
    expect(checkOf(pull.head)?.output?.title).toBe('Ready to merge — round 1 · no findings')
    expect(await readinessOf(pull)).toMatchObject({ round: 1, isReady: true })
    expect(await allPulls()).toMatchObject([{ repositoryId: 901, title: 'Begin anew' }])
  })

  test('hears nothing of a review that was under way for the other', async () => {
    model.hold()
    await pushed(known, sha('b'))
    await modelAsked(2)
    const pull = openInItsPlace()
    model.findings = []
    await opened(pull)
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'b:superseded', 'd:completed'])
    expect(await last()).toMatchObject({ round: 1, loopVerdict: 'mergeable' })
    expect(github.reviews.map(({ commit }) => commit[0])).toEqual(['a', 'd'])
  })

  test('leaves the other its rounds, which go on under its own new name', async () => {
    const id = (await last())?.id ?? ''
    await readPull(openInItsPlace())
    expect(await getPullRequestReviews(id)).toMatchObject({ pushes: [{ id }], pull: null })

    github.pulls.splice(0, 1, change(known, OTHER_NAME))
    await pushed(known, sha('b'))
    await allDone()
    expect(await last()).toMatchObject({ ...OTHER_NAME, round: 2, loopVerdict: 'needs_changes' })
    const names = (await allPulls()).map(({ repo, repositoryId }) => `${repo} ${repositoryId}`)
    expect(names.toSorted()).toEqual(['shop 901', 'store 900'])
  })

  test('keeps its place when a word about the other comes late', async () => {
    const late = eventOf(known, 'edited')
    await readPull(openInItsPlace())
    await receivePullRequest(late, 'none')
    expect(await allPulls()).toMatchObject([{ repositoryId: 901, title: 'Begin anew' }])
  })
})
