import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import * as access from '../../src/github-access/access'
import * as client from '../../src/review/github/client'
import { askGithub } from '../../src/review/run/pull-request'
import { accountsOnGithub, type GithubAccounts } from '../support/accounts'
import { eventually } from '../support/eventually'
import { lookIsOver } from '../support/look-is-over'
import { startFakeStudio } from '../support/studio'

const ACME = 201
const GLOBEX = 202
const SITE = 9001

const studio = startFakeStudio()
afterAll(() => studio.stop())
afterEach(lookIsOver)

let github: GithubAccounts

/** GitHub leads from the old name to the new one, for whoever may read it there. */
const answersAs = (slug: string) => {
  const side = { ref: 'main', sha: 'a'.repeat(40), repo: { id: SITE, full_name: slug } }
  const pull = { number: 7, title: 'Hold the queue', state: 'open', head: side, base: side }
  spyOn(client, 'octokitFor').mockResolvedValue({ request: async () => ({ data: pull }) } as never)
}
const ask = () => askGithub({ owner: 'acme-web', repo: 'site', prNumber: 7 })
const reviewedAs = async () =>
  (await db.select().from(pullRequestTable)).map(({ owner, repo }) => `${owner}/${repo}`)

beforeEach(async () => {
  await emptyTestDatabase(db)
  studio.reset()
  github = accountsOnGithub()
  github.addAccount(ACME, 'acme-web')
  github.addAccount(GLOBEX, 'globex-web')
  spyOn(access, 'githubAsApp').mockImplementation(() => github.source)
  const known = { owner: 'acme-web', repo: 'site', number: 7, repositoryId: SITE }
  await db.insert(pullRequestTable).values(known)
})

describe('GitHub answers about a pull request under another name than it was asked by', () => {
  test('its rows take the name, and studio hears of it', async () => {
    answersAs('acme-web/www')
    await ask()
    expect(await reviewedAs()).toEqual(['acme-web/www'])
    await eventually(() => expect(studio.paths()).toEqual(['repositories/renamed']))
  })

  test('of another account that was let in here as well', async () => {
    answersAs('globex-web/site')
    await ask()
    expect(await reviewedAs()).toEqual(['globex-web/site'])
    await eventually(() => expect(studio.paths()).toEqual(['repositories/renamed']))
  })

  test.each([
    ['that does not have the App', 203, false],
    ['that waits for a member to approve it', 204, true],
  ])('of an account %s: all of it stays until it is let in', async (_, id, hasApp) => {
    studio.standing = { isApproved: false, isKnown: true }
    github.addAccount(id, 'initech', { hasApp })
    answersAs('initech/site')
    expect((await ask()).pull).toMatchObject({ owner: 'acme-web', repo: 'site' })
    expect(await reviewedAs()).toEqual(['acme-web/site'])
    await Bun.sleep(20)
    expect(studio.paths()).toEqual([])
  })

  test('of any account, where there is no App to say who let it in', async () => {
    spyOn(access, 'githubAsApp').mockImplementation(() => null)
    answersAs('initech/site')
    await ask()
    expect(await reviewedAs()).toEqual(['initech/site'])
  })
})
