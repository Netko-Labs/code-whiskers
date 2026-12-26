import { afterEach, expect, mock, test } from 'bun:test'
import { fetchDeltaDiff } from '../src/review/delta'
import { fakeGithub } from './support/github'
import { REF } from './support/pull-request'
import { COMPARE } from './support/recheck'

const COMMIT = { parents: [{}] }
const MERGE = { parents: [{}, {}] }

afterEach(() => mock.restore())

test.each([
  ['commits of the author alone', [COMMIT, COMMIT], 2, false],
  ['a merge among its commits', [COMMIT, MERGE, COMMIT], 3, true],
  ['more commits than GitHub names', [COMMIT, COMMIT], 251, true],
])('whether the base branch can be in a push of %s', async (_, commits, total, hasMerge) => {
  fakeGithub({
    [COMPARE]: ({ mediaType }) =>
      mediaType ? 'all of it' : { status: 'ahead', files: [], commits, total_commits: total },
  })
  expect(await fetchDeltaDiff(REF, 'aaaaaaa1', 'aaaaaaa2')).toEqual({ raw: 'all of it', hasMerge })
})
