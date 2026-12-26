import { describe, expect, test } from 'bun:test'
import type { TriageRecord } from '@/integrations/studio-api'
import type { WhiskersIssue, WhiskersProject, WhiskersRelease } from '@/integrations/whiskers'
import type { IssueListFacts } from './types'
import {
  assignedIssueIds,
  bulkTargets,
  cleanIssueSearch,
  filterOptions,
  isIssueSearchFiltered,
  isPutAway,
  issueListParams,
  listNote,
  listViewOf,
  parseIssueSearch,
  sharedAssignee,
  silentProjectsOf,
  suggestedViewName,
  usersText,
} from './utils'

function issue(id: string, overrides: Partial<WhiskersIssue> = {}): WhiskersIssue {
  return {
    id,
    projectId: 'p1',
    fingerprint: id,
    title: 'Issue',
    level: 'error',
    status: 'unresolved',
    eventCount: 1,
    userCount: 1,
    firstSeen: new Date(0),
    lastSeen: new Date(0),
    firstRelease: null,
    lastRelease: null,
    resolvedInRelease: null,
    resolvedAt: null,
    archivedUntil: null,
    archiveUntilEvents: null,
    archiveUntilUsers: null,
    regressedAt: null,
    unarchivedAt: null,
    badges: [],
    trend: [],
    culprit: null,
    ...overrides,
  }
}

const idsOf = (issues: WhiskersIssue[]) => issues.map(({ id }) => id)

describe('the address of a list', () => {
  test('every filter survives being written and read again', () => {
    const search = {
      status: 'resolved',
      q: 'time zone',
      environment: 'preview-418',
      release: 'checkout@4.12.1',
      mine: '1',
      sort: 'users',
    } as const
    expect(parseIssueSearch({ ...cleanIssueSearch(search) })).toEqual(search)
  })

  test('a view is offered a name studio takes, however long its filters are', () => {
    const nameOf = (release: string) =>
      suggestedViewName({ kind: 'issues', search: { release, mine: '1', sort: 'users' } })
    expect(nameOf('4f1c9a7e2b6d8035a1c4e7f90b2d5a8c3e6f1047')).toBe(
      'Unresolved · 4f1c9a7 · assigned to me · most users first',
    )
    expect(nameOf('checkout@4.12.1-'.repeat(12))).toHaveLength(80)
  })

  test('defaults and empty filters leave a plain address', () => {
    expect(
      cleanIssueSearch({ status: 'unresolved', sort: 'last_seen', q: '', release: undefined }),
    ).toEqual({})
  })

  test('a link from before statuses had names still opens its tab', () => {
    expect(parseIssueSearch({ tab: 2 })).toEqual({ status: 'archived' })
    expect(parseIssueSearch({ tab: '9' })).toEqual({})
  })

  test('nonsense in the address is dropped, a number the router parsed is not', () => {
    expect(parseIssueSearch({ status: 'nope', sort: 'loudest', q: 500, mine: 'yes' })).toEqual({
      q: '500',
    })
  })

  test('a status is a place to be, everything else is a filter', () => {
    expect(isIssueSearchFiltered({ status: 'archived', sort: 'users' })).toBe(false)
    expect(isIssueSearchFiltered({ environment: 'staging' })).toBe(true)
  })
})

describe('what the list asks for', () => {
  test('regressions are unresolved issues with one badge, whatever the address says', () => {
    expect(issueListParams('regressions', { status: 'archived' }, ['1'], undefined)).toMatchObject({
      status: 'unresolved',
      isRegressed: true,
    })
    expect(issueListParams('issues', {}, ['1'], undefined).isRegressed).toBeUndefined()
  })
})

describe('the note under the list', () => {
  test('a filter that narrows the list and not its numbers says so, on every tab', () => {
    const whole = 'The numbers are of the whole issue, in every environment and release.'
    expect(listNote('issues', { status: 'unresolved', environment: 'staging' })).toBe(whole)
    expect(listNote('issues', { status: 'resolved', release: 'api@1.4.0' })).toBe(whole)
    expect(listNote('regressions', { status: 'unresolved', environment: 'staging' })).toBe(whole)
  })

  test('without one only what the tab alone does not say is said', () => {
    expect(listNote('issues', { status: 'unresolved' })).toBeUndefined()
    expect(listNote('issues', { status: 'all' })).toBeUndefined()
    expect(listNote('issues', { status: 'resolved' })).toContain('reopens')
    expect(listNote('regressions', { status: 'unresolved' })).toContain('last 7 days')
  })
})

describe('assignedIssueIds', () => {
  const record = (itemRef: string, overrides: Partial<TriageRecord> = {}): TriageRecord => ({
    scope: 'project:1',
    itemKind: 'issue',
    itemRef,
    status: 'open',
    assigneeUserId: 'me',
    snoozedUntil: null,
    note: null,
    updatedAt: new Date(0),
    ...overrides,
  })

  test('only issues, and only the viewer’s', () => {
    const records = [
      record('mine'),
      record('theirs', { assigneeUserId: 'you' }),
      record('nobody', { assigneeUserId: null }),
      record('review', { itemKind: 'review' }),
    ]
    expect(assignedIssueIds(records, 'me', 'unresolved')).toEqual(['mine'])
    expect(assignedIssueIds(records, undefined, 'unresolved')).toEqual([])
  })

  test('a short set goes whole, so an issue whose change is still on its way shows', () => {
    const records = [record('open'), record('done', { status: 'resolved' })]
    expect(assignedIssueIds(records, 'me', 'unresolved')).toEqual(['open', 'done'])
  })

  test('years of resolved issues are left out once the set outgrows a request', () => {
    const old = Array.from({ length: 150 }, (_, n) => record(`old-${n}`, { status: 'resolved' }))
    const records = [...old, record('open'), record('quiet', { status: 'archived' })]
    expect(assignedIssueIds(records, 'me', 'unresolved')).toEqual(['open'])
    expect(assignedIssueIds(records, 'me', 'archived')).toEqual(['quiet'])
    expect(assignedIssueIds(records, 'me', 'all')).toHaveLength(152)
  })
})

describe('listViewOf', () => {
  const facts = (overrides: Partial<IssueListFacts>): IssueListFacts => ({
    rowCount: 0,
    isPending: false,
    isFailed: false,
    isFiltered: false,
    hasNoProjects: false,
    isOutOfReach: false,
    isSilent: false,
    ...overrides,
  })

  test('a failed read is said, never shown as an empty list', () => {
    expect(listViewOf(facts({ isFailed: true }))).toBe('failed')
    expect(listViewOf(facts({ isFailed: true, isFiltered: true }))).toBe('failed')
    expect(listViewOf(facts({ isFailed: true, hasNoProjects: true }))).toBe('failed')
  })

  test('nothing is claimed to be empty before the answer is in', () => {
    expect(listViewOf(facts({ isPending: true, isOutOfReach: true }))).toBe('loading')
    expect(listViewOf(facts({ isPending: true, isFiltered: true }))).toBe('loading')
  })

  test('rows that loaded stay up when a refresh fails', () => {
    expect(listViewOf(facts({ rowCount: 3, isFailed: true }))).toBe('rows')
  })

  test('an empty list says why: setup before filters, filters before all is well', () => {
    expect(listViewOf(facts({ hasNoProjects: true, isFiltered: true }))).toBe('no-projects')
    expect(listViewOf(facts({ isOutOfReach: true, isFiltered: true }))).toBe('out-of-reach')
    expect(listViewOf(facts({ isFiltered: true, isSilent: true }))).toBe('no-matches')
    expect(listViewOf(facts({ isSilent: true }))).toBe('silent')
    expect(listViewOf(facts({}))).toBe('empty')
  })
})

describe('silentProjectsOf', () => {
  const project = (id: string, lastEventAt: Date | null = null) =>
    ({ id, name: id, lastEventAt }) as WhiskersProject
  const quiet = [project('a'), project('b')]

  test('no issues is only good news once something has been heard', () => {
    expect(silentProjectsOf(quiet).map(({ id }) => id)).toEqual(['a', 'b'])
    expect(silentProjectsOf([...quiet, project('c', new Date(0))])).toEqual([])
  })

  test('only the projects in view count', () => {
    const projects = [...quiet, project('c', new Date(0))]
    expect(silentProjectsOf(projects, ['b']).map(({ id }) => id)).toEqual(['b'])
    expect(silentProjectsOf(projects, ['c'])).toEqual([])
    expect(silentProjectsOf(projects, [])).toEqual([])
  })
})

describe('filterOptions', () => {
  const release = (name: string, day: number, environments: string[]): WhiskersRelease => ({
    id: name,
    projectId: '1',
    release: name,
    environment: null,
    environments: environments.map((environment) => ({
      name: environment,
      isCurrent: true,
      deployedAt: null,
    })),
    firstSeen: new Date(0),
    lastSeen: new Date(day * 86_400_000),
    events: 1,
    issues: 1,
    newIssues: 0,
    newErrors: 0,
    trend: [],
    commitCount: 0,
    lastDeploy: null,
    repository: null,
    commitSha: null,
  })
  const releases = [release('1.0', 1, ['production']), release('1.1', 2, ['staging'])]

  test('an environment only events know can be picked, each named once', () => {
    expect(filterOptions(releases, ['preview-418', 'production'], {}).environments).toEqual([
      'preview-418',
      'production',
      'staging',
    ])
  })

  test('releases come newest first', () => {
    expect(filterOptions(releases, [], {}).releases).toEqual(['1.1', '1.0'])
  })

  test('what the address filters by can always be switched off', () => {
    const { environments, releases: names } = filterOptions([], [], {
      environment: 'gone',
      release: '0.9',
    })
    expect(environments).toEqual(['gone'])
    expect(names).toEqual(['0.9'])
  })
})

test('an issue no event named a user for does not read as nobody hit', () => {
  expect([usersText(0), usersText(7)]).toEqual(['–', '7'])
})

describe('bulk actions', () => {
  test('each action takes the issues it would change, so a mixed pick can be reopened', () => {
    const picked = [
      issue('open'),
      issue('done', { status: 'resolved' }),
      issue('quiet', { status: 'archived' }),
    ]
    const targets = bulkTargets(picked)
    expect(idsOf(targets.resolve)).toEqual(['open', 'quiet'])
    expect(idsOf(targets.archive)).toEqual(['open', 'done'])
    expect(idsOf(targets.reopen)).toEqual(['done', 'quiet'])
  })

  test('an action that would change nothing has no targets', () => {
    expect(bulkTargets([issue('open')]).reopen).toEqual([])
  })

  test('e reopens a pick that is all put away, as it does on the page of one issue', () => {
    const [done, quiet] = [issue('a', { status: 'resolved' }), issue('b', { status: 'archived' })]
    expect(isPutAway([done, quiet])).toBe(true)
    expect(isPutAway([done, issue('open')])).toBe(false)
  })

  test('a pick names its assignee only when all share one, and can be unassigned when any has one', () => {
    expect(sharedAssignee(['a', 'a'])).toEqual({ assigneeUserId: 'a', canUnassign: true })
    expect(sharedAssignee(['a', null])).toEqual({ assigneeUserId: null, canUnassign: true })
    expect(sharedAssignee([null, null])).toEqual({ assigneeUserId: null, canUnassign: false })
  })
})
