import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getRelease } from '../src/queries/releases'
import { MAX_RELEASE_COMMITS, syncReleaseCommits } from '../src/releases'
import { daysIn, startWithTwoProjects } from './shared/release-rows'
import { fakeGithub } from './support/github'

const COMPARE = 'GET /repos/{owner}/{repo}/compare/{basehead}'
const COMMIT = 'GET /repos/{owner}/{repo}/commits/{ref}'

const commitOf = ({ ref }: { ref?: string }) => ({
  sha: ref,
  commit: {
    message: `work (#${Number(ref?.slice(4)) + 1})`,
    author: { name: 'Ana', date: daysIn(1).toISOString() },
  },
  files: [{ filename: `src/${ref}.ts` }],
})

beforeEach(startWithTwoProjects)
afterEach(() => mock.restore())

test('a release of more commits than are kept keeps the newest, its own among them', async () => {
  const shas = Array.from({ length: MAX_RELEASE_COMMITS + 70 }, (_, index) => `sha-${index}`)
  const last = shas.at(-1)
  const [, after] = await db
    .insert(releaseTable)
    .values([
      { projectId: 'web', version: 'before', commitSha: 'aaaaaaa', firstSeen: daysIn(1) },
      { projectId: 'web', version: 'after', commitSha: last, firstSeen: daysIn(2) },
    ])
    .returning({ id: releaseTable.id })
  const github = fakeGithub({
    [COMPARE]: { commits: shas.map((sha) => ({ sha })) },
    [COMMIT]: commitOf,
  })

  await syncReleaseCommits(after?.id as string)

  expect(github.to(COMPARE)).toEqual([
    { owner: 'acme', repo: 'web', basehead: `aaaaaaa...${last}` },
  ])
  const detail = await getRelease({ projectId: 'web', version: 'after' })
  expect(detail?.commits.map(({ sha }) => sha).sort()).toEqual(
    shas.slice(-MAX_RELEASE_COMMITS).sort(),
  )
  expect(detail?.isCommitsTruncated).toBe(true)
})
