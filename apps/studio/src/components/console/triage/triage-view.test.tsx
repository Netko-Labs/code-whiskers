import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import { membersQuery, organizationsQuery, type TriageRecord } from '@/integrations/studio-api'
import {
  type WhiskersIssue,
  whiskersIssuesQuery,
  whiskersOpenPullRequestsQuery,
  whiskersPullRequestsByRefQuery,
} from '@/integrations/whiskers'
import { proseOf, renderPage, wordsOf } from '@/shared/render-page'
import { finding, review, seedPullRequest } from '../code-review/shared/review-fixtures'
import { DONE_READ, REGRESSED_ISSUE_QUERY } from '../shared/console-data'
import {
  AT,
  type ConsoleSeed,
  issueRow,
  patternRow,
  pullRow,
  ruleRow,
  seedConsole,
  triageRecord,
  VIEWER,
} from '../shared/console-fixtures'
import type { TriageBucket } from '../shared/console-model'
import type { TriageSearch } from '../shared/console-routing'
import { TriageView } from './triage-view'

beforeEach(() => setSystemTime(AT))
afterEach(() => setSystemTime())

const FULL: ConsoleSeed = {
  waiting: [issueRow({ badges: ['regressed'], regressedRelease: 'checkout@4.12.1' })],
  pulls: [pullRow({ open: { critical: 0, high: 1, medium: 0, low: 0 } })],
  patterns: [patternRow({ hourly: [0, 14] })],
  rules: [ruleRow()],
}

const inbox = (seed: ConsoleSeed = {}, search: TriageSearch = {}, bucket: TriageBucket = 'inbox') =>
  renderPage(<TriageView bucket={bucket} search={search} />, {
    seed: (queryClient) => seedConsole(queryClient, seed),
  })

describe('the rows', () => {
  test('say why each is here, in words, and never in capitals or codes', async () => {
    const words = proseOf(await inbox(FULL))
    expect(words).toContain('Came back in checkout@4.12.1 · 19 events · project 1')
    expect(words).toContain('1 to fix · web#7')
    expect(words).toContain('14 log lines this hour · checkout-api')
    expect(words).toContain('Alert firing · when a new issue appears · acme')
    expect(words).not.toMatch(/REGRESSED|P\d|critical/)
  })

  test('at one in the morning, what came an hour before midnight is from yesterday', async () => {
    const hours = (count: number) => new Date(AT.getFullYear(), AT.getMonth(), AT.getDate(), count)
    setSystemTime(hours(1))
    const words = wordsOf(await inbox({ waiting: [issueRow({ lastSeen: hours(-1) })] }))
    expect(words).toContain('Yesterday')
    expect(words).not.toContain('This week')
  })

  test('a log pattern that repeats an open issue is not a second row', async () => {
    const repeated = patternRow({ issueId: 'issue-1', hourly: [0, 14] })
    const words = proseOf(await inbox({ waiting: [issueRow()], patterns: [repeated] }))
    expect(words).toContain('New · 19 events · 14 log lines · project 1')
    expect(words).not.toContain('14 log lines this hour')
  })

  test('forty more issues are said, with the way to them', async () => {
    const html = await inbox({ waiting: [issueRow()], beyond: 40 })
    expect(wordsOf(html)).toContain('Load 40 more issues')
  })

  test('however many are new, the one that came back is among them, and counted once', async () => {
    const cameBack = issueRow({ id: 'back', title: 'JobStalledError', badges: ['regressed'] })
    const flooded = async (beyond: number) =>
      wordsOf(
        await renderPage(<TriageView bucket="inbox" search={{}} />, {
          seed: (queryClient) => {
            seedConsole(queryClient, { waiting: [issueRow()], beyond })
            queryClient.setQueryData(whiskersIssuesQuery(REGRESSED_ISSUE_QUERY).queryKey, {
              pages: [{ issues: [cameBack], nextCursor: null, total: 1 }],
              pageParams: [null],
            })
          },
        }),
      )
    const words = await flooded(40)
    expect(words).toContain('JobStalledError')
    expect(words).toContain('Load 39 more issues')
    expect(await flooded(1)).not.toContain('Load')
    expect(await flooded(0)).not.toContain('JobStalledError')
  })
})

describe('what is open beside the list', () => {
  const opened = (sel: string, patch: ConsoleSeed = {}) => inbox({ ...FULL, ...patch }, { sel })

  test('has its decisions on buttons, each with its key', async () => {
    const html = await opened('acme/web#7')
    for (const [name, key] of [
      ['Done', 'e'],
      ['Snooze', 's'],
      ['Assign', 'i'],
    ]) {
      expect(html).toMatch(new RegExp(`<button[^>]*aria-keyshortcuts="${key}"[^>]*>.*?${name}`))
    }
    expect(html).toContain('aria-keyshortcuts="Enter"')
    expect(html).toContain('href="/console/reviews/review-1"')
  })

  test('a pull request has its review there: where it stands and what is left', async () => {
    const words = proseOf(
      await renderPage(<TriageView bucket="inbox" search={{ sel: 'acme/web#7' }} />, {
        seed: (queryClient) => {
          seedConsole(queryClient, FULL)
          seedPullRequest({
            pushes: [review('review-1', 1, { round: 2 })],
            findings: [finding('review-1', 'Charged twice', { severity: 'critical' })],
          })(queryClient)
        },
      }),
    )
    expect(words).toContain('Round 2 of 5. One critical finding left')
    expect(words).toContain('Charged twice')
  })

  test('a pull request merged while it is open there has nothing left to decide', async () => {
    const standing = async (state: 'open' | 'merged') => {
      const html = await renderPage(<TriageView bucket="inbox" search={{ sel: 'acme/web#7' }} />, {
        seed: (queryClient) => {
          seedConsole(queryClient, FULL)
          const pushes = [review('review-1', 1)]
          seedPullRequest({ pushes, findings: [], pullRequest: { state } })(queryClient)
        },
      })
      const head = html.slice(html.lastIndexOf('<svg', html.indexOf('<h2')))
      return { ring: head.match(/aria-label="([^"]+)"/)?.[1], html }
    }
    const open = await standing('open')
    expect(open.ring).toBe('Needs changes')
    expect(open.html).toContain('aria-keyshortcuts="e"')
    const merged = await standing('merged')
    expect(merged.ring).toBe('Merged')
    expect(merged.html).not.toMatch(/aria-keyshortcuts="[eis]"/)
  })

  test('a log pattern goes to the lines of that service with that text', async () => {
    const html = await opened('project:1/log:feedface01')
    expect(html).toMatch(/href="\/console\/live-logs\?[^"]*service=checkout-api/)
    expect(wordsOf(html)).toContain('14 lines in the last hour, 14 in the last 24.')
  })

  test('a wordless pattern still leads to its service’s lines', async () => {
    const patterns = [patternRow({ pattern: '<id>', hourly: [0, 14] })]
    const html = await opened('project:1/log:feedface01', { patterns })
    expect(html).toContain('Lines from this service')
    expect(html).toMatch(/href="\/console\/live-logs\?[^"]*service=checkout-api/)
    expect(html).not.toContain('All of them')
  })

  test('a service and a project of one name are said once', async () => {
    const pattern = patternRow({ service: 'web', hourly: [0, 14] })
    const projects = [{ id: '1', name: 'web' }] as never
    const html = await opened('project:1/log:feedface01', { patterns: [pattern], projects })
    expect(html).toMatch(/<a[^>]*href="\/console\/projects\/1"[^>]*>web<\/a>/)
    expect(html).not.toContain('<span class="font-mono">web</span>')
  })

  test('an alert says what it waits for and can be muted', async () => {
    const html = await opened('alert:rule-1')
    expect(html).toMatch(/<button[^>]*aria-keyshortcuts="e"[^>]*>Mute/)
    expect(html).toContain('href="/console/alerts/rule-1"')
  })

  test('snoozed says until when, and s ends it', async () => {
    const snoozedUntil = new Date(AT.getTime() + 24 * 60 * 60 * 1000)
    const records = [triageRecord({ status: 'snoozed', snoozedUntil })]
    const html = await inbox({ ...FULL, records }, {}, 'snoozed')
    expect(proseOf(html)).toMatch(/Snoozed until .+ · web#7/)
    expect(html).toMatch(/<button[^>]*aria-keyshortcuts="s"[^>]*>Unsnooze/)
  })
})

describe('"Show done"', () => {
  const done = triageRecord({
    status: 'archived',
    updatedAt: AT,
    decidedByUserId: 'u-ada',
    decidedByName: 'Ada Lovelace',
  })

  test('lists what was decided and by whom, with the way back', async () => {
    const html = await inbox({ ...FULL, records: [done] }, { done: 1 })
    expect(proseOf(html)).toContain('Done by Ada Lovelace · web#7')
    expect(wordsOf(html)).not.toContain('Came back')
    expect(html).toMatch(/<button[^>]*aria-keyshortcuts="e"[^>]*>.*?Move back/)
  })

  test('a pull request merged since has nothing left to decide', async () => {
    const pulls = [pullRow({ state: 'merged' })]
    const html = await inbox({ pulls, records: [done] }, { done: 1 })
    expect(proseOf(html)).toContain('Done by Ada Lovelace · web#7 · merged since')
    expect(html).not.toContain('Move back')
  })

  test('what is gone since is not listed, but nobody is left to wonder where it went', async () => {
    const records = [done, { ...done, itemRef: '#8' }]
    const words = wordsOf(await inbox({ ...FULL, records }, { done: 1 }))
    expect(words).toContain('One more decision was about something closed, deleted')
  })

  test('a busy week says that it is not all of it', async () => {
    const all = Array.from({ length: DONE_READ + 1 }, (_, i) => ({ ...done, itemRef: `#${i}` }))
    const busy = async (records: typeof all) => {
      const pulls = records.map((_, number) => pullRow({ number }))
      return wordsOf(await inbox({ pulls, records }, { done: 1 }))
    }
    const note = `Only the last ${DONE_READ} decisions are listed.`
    expect(await busy(all)).toContain(note)
    expect(await busy(all.slice(0, 3))).not.toContain(note)
  })

  test('nothing decided is one line, not the empty inbox', async () => {
    const words = wordsOf(await inbox({}, { done: 1 }))
    expect(words).toContain('Nothing done in the last 7 days')
    expect(words).not.toContain('Nothing needs you')
  })
})

test('who has it is on the row, except where everything is mine', async () => {
  const records = [triageRecord({ assigneeUserId: VIEWER.id })]
  const member = { ...VIEWER, image: null, organizations: ['acme'], lastSyncedAt: AT }
  const rows = async (bucket: TriageBucket) =>
    wordsOf(
      await renderPage(<TriageView bucket={bucket} search={{}} />, {
        seed: (queryClient) => {
          seedConsole(queryClient, { pulls: [pullRow()], records })
          queryClient.setQueryData(membersQuery().queryKey, [{ ...member, lastActiveAt: null }])
        },
      }),
    )
  expect(await rows('inbox')).toContain('assigned to Mina Sato')
  expect(await rows('assigned')).not.toContain('assigned to Mina Sato')
})

test('an issue that waits for nobody stays with whoever took it, and comes with its snooze', async () => {
  const quiet = issueRow({ title: 'JobStalledError', badges: [] })
  const ref = { scope: 'project:1', itemKind: 'issue', itemRef: quiet.id } as const
  const rows = async (bucket: TriageBucket, issue: WhiskersIssue, record: Partial<TriageRecord>) =>
    wordsOf(
      await inbox({ held: [issue], records: [triageRecord({ ...ref, ...record })] }, {}, bucket),
    )
  const tomorrow = new Date(AT.getTime() + 24 * 60 * 60 * 1000)
  const snoozed = issueRow({ ...quiet, status: 'archived', archivedUntil: tomorrow })
  const until = { archiveMode: 'until', archiveValue: tomorrow.toISOString() } as const

  expect(await rows('assigned', quiet, { assigneeUserId: VIEWER.id })).toContain('JobStalledError')
  expect(await rows('inbox', quiet, { assigneeUserId: VIEWER.id })).not.toContain('JobStalledError')
  expect(await rows('snoozed', snoozed, { status: 'archived', ...until })).toContain(
    'JobStalledError',
  )
})

test('a pull request too far down the list of open ones is found under Assigned and Snoozed', async () => {
  const further = pullRow({ title: 'Round tax per line', band: 'in_loop' })
  const rows = async (bucket: TriageBucket, record: Partial<TriageRecord>) =>
    wordsOf(
      await renderPage(<TriageView bucket={bucket} search={{}} />, {
        seed: (queryClient) => {
          seedConsole(queryClient, { records: [triageRecord(record)] })
          const others = [pullRow({ number: 8, band: 'in_loop' })]
          const open = whiskersOpenPullRequestsQuery()
          queryClient.setQueryData(open.queryKey, { pulls: others, isCut: true })
          const held = whiskersPullRequestsByRefQuery(['acme/web#7'])
          queryClient.setQueryData(held.queryKey, { pulls: [further], isCut: false })
        },
      }),
    )
  const snoozed = { status: 'snoozed', snoozedUntil: new Date(AT.getTime() + 60_000) } as const
  for (const words of [
    await rows('assigned', { assigneeUserId: VIEWER.id }),
    await rows('snoozed', snoozed),
  ]) {
    expect(words).toContain('Round tax per line')
    expect(words).not.toContain('Only the pull requests that moved last were read.')
  }
  expect(await rows('inbox', {})).toContain('Nothing needs you')
})

test('the open review has no decision buttons or keys outside its organization', async () => {
  const html = await renderPage(<TriageView bucket="inbox" search={{ sel: 'acme/web#7' }} />, {
    seed: (client) => {
      seedConsole(client, FULL)
      client.setQueryData(organizationsQuery().queryKey, [])
    },
  })
  expect(proseOf(html)).toContain('acme is not one of yours here')
  expect(html).not.toMatch(/aria-keyshortcuts="[eis]"/)
  expect(html).toContain('aria-keyshortcuts="Enter"')
})
