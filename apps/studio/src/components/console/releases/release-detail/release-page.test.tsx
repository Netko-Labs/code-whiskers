import { describe, expect, test } from 'bun:test'
import { ResponseError } from '@/integrations/observability'
import {
  type WhiskersProject,
  type WhiskersReleaseDetail,
  whiskersProjectQuery,
  whiskersReleaseQuery,
} from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { ReleasePage } from './release-page'

const failWith = (status: number) =>
  renderPage(<ReleasePage projectId="7" version="web@2.1.0" />, {
    seed: (queryClient) =>
      failRead(
        queryClient,
        whiskersReleaseQuery('7', 'web@2.1.0').queryKey,
        new ResponseError(`whiskers responded ${status}`, status),
      ),
  })

const COMMIT = {
  sha: 'b7e2c4d',
  message: 'ship it',
  authorName: 'Ana',
  authorLogin: null,
  authorAvatar: null,
  committedAt: new Date(),
  prNumber: null,
  files: [],
  review: null,
  suspectIssueIds: [],
}

const DETAIL = {
  release: { projectId: '7', version: 'web@2.1.0', firstSeen: new Date(), lastSeen: new Date() },
  repository: 'acme/web',
  previousVersion: null,
  commitStatus: 'synced',
  stats: { events: 0, issues: 0, users: 0, newIssues: 0 },
  environments: [],
  histogram: [],
  newIssues: [],
  regressedIssues: [],
  resolvedIssues: [],
  deploys: [],
  cursors: { new: null, regressed: null, resolved: null, deploys: null },
  commits: [COMMIT],
  isCommitsTruncated: false,
  compareUrl: null,
} as unknown as WhiskersReleaseDetail

const show = (patch: Partial<WhiskersReleaseDetail> = {}) =>
  renderPage(<ReleasePage projectId="7" version="web@2.1.0" />, {
    seed: (queryClient) => {
      queryClient.setQueryData(whiskersReleaseQuery('7', 'web@2.1.0').queryKey, {
        ...DETAIL,
        ...patch,
      })
      queryClient.setQueryData(whiskersProjectQuery('7').queryKey, {
        name: 'checkout-api',
      } as WhiskersProject)
    },
  })

test('a release says a thing once, and a commit of this moment has no age yet', async () => {
  const html = await show()
  expect(html.split('checkout-api')).toHaveLength(2)
  expect(html).toContain('ship it')
  expect(html).not.toContain('0s ago')
})

test('whether it broke something and whether it is out stand out from what is muted', async () => {
  expect(await show()).toContain(
    '<span class="text-foreground">Nothing new broke in it. No deploy or event says where it runs.</span>',
  )
})

test('without events there is no last one, and events that name no user are not "0 people"', async () => {
  const deployed = await show()
  expect(deployed).toContain('No event is stored for it.')
  expect(deployed).not.toContain('Last one')
  expect(deployed).not.toContain('People affected')
  const withUsers = (users: number) => show({ stats: { ...DETAIL.stats, events: 3, users } })
  expect(await withUsers(0)).toContain('No event names a user')
  expect(await withUsers(2)).not.toContain('No event names a user')
})

test('a release leads to its issues once it has any', async () => {
  expect(await show()).not.toContain('See issues')
  expect(await show({ stats: { ...DETAIL.stats, issues: 2 } })).toContain('See issues')
})

test('only what it did to the issues has a list; the rest is one line under them', async () => {
  const quiet = await show()
  expect(quiet).toContain('No issue was first seen in it, none came back in it')
  expect(quiet).not.toContain('What it broke')
  const broke = await show({
    stats: { ...DETAIL.stats, newIssues: 1 },
    newIssues: [
      { id: 'a', title: 'TypeError: boom', level: 'error', badges: [], lastSeen: new Date() },
    ],
  } as unknown as Partial<WhiskersReleaseDetail>)
  expect(broke).toContain('What it broke')
  expect(broke).toContain('No issue came back in it and none was resolved with it.')
  expect(broke).not.toContain('What it fixed')
})

test('the link of a deploy stands on the line of its row, where a phone folds it too', async () => {
  const deploy = {
    id: 'd1',
    environment: 'production',
    name: null,
    url: 'https://ci.acme.dev/1',
    deployedAt: new Date(),
    isActive: true,
    isThisRelease: true,
  }
  const html = await show({ deploys: [deploy] } as unknown as Partial<WhiskersReleaseDetail>)
  expect(html).toMatch(/title="https:\/\/ci\.acme\.dev\/1" class="[^"]*leading-5/)
})

test('a list of commits that was cut says so wherever it counts them, and leads to all of them', async () => {
  const many = {
    commits: Array.from({ length: 50 }, (_, index) => ({ ...COMMIT, sha: `${index}`.repeat(7) })),
    compareUrl: 'https://github.com/acme/web/compare/a...b',
  }
  const cut = await show({ ...many, isCommitsTruncated: true })
  expect(cut.split('50+')).toHaveLength(3)
  expect(cut).toContain('See every commit on GitHub')
  const whole = await show(many)
  expect(whole).not.toContain('50+')
  expect(whole).toContain('Compare on GitHub')
})

test('a list of issues that was cut says of how many, and loads the rest', async () => {
  const issue = { title: 'TypeError: boom', level: 'error', badges: [], lastSeen: new Date() }
  const broke = {
    stats: { ...DETAIL.stats, newIssues: 1_240 },
    newIssues: ['a', 'b'].map((id) => ({ ...issue, id })),
  } as unknown as Partial<WhiskersReleaseDetail>
  const cut = proseOf(await show({ ...broke, cursors: { ...DETAIL.cursors, new: 'next' } }))
  expect(cut).toMatch(/2 of 1,240 issues Load more/)
  expect(proseOf(await show(broke))).not.toContain('Load more')
})

describe('a release that cannot be shown', () => {
  test('is offered again after an outage, and not called missing', async () => {
    const html = await failWith(502)
    expect(html).toContain('The release did not load')
    expect(html).toContain('Try again')
    expect(html).not.toContain('not found')
  })

  test('is called missing when nothing named it, with the way to the others', async () => {
    const html = await failWith(404)
    expect(html).toContain('Release not found')
    expect(html).toContain('href="/console/releases"')
  })
})

test('long names wrap in the description and within the commits column', async () => {
  const name = 'E'.repeat(120)
  const previousVersion = 'V'.repeat(120)
  const html = await show({
    environments: [{ name, isCurrent: true, deployedAt: null, count: 1 }],
    previousVersion,
  })
  expect(html).toMatch(/<p class="[^"]*wrap-anywhere[^"]*"><span[^>]*>[^<]*E{120}/)
  expect(html).toMatch(/>Commits<\/h2><div class="[^"]*max-w-full[^"]*">/)
  expect(html).toMatch(/since <a [^>]*wrap-anywhere[^>]*>V{120}<\/a>/)
})
