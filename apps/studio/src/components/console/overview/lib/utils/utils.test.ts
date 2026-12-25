import { describe, expect, test } from 'bun:test'
import type { RecentTriageActivity } from '@/integrations/studio-api'
import type {
  WhiskersInstance,
  WhiskersIssue,
  WhiskersProject,
  WhiskersReview,
} from '@/integrations/whiskers'
import {
  issueRow,
  itemOf,
  patternRow,
  pullRow,
  reviewRow,
  ruleRow,
} from '../../../shared/console-fixtures'
import type { ConsoleItem } from '../../../shared/console-model'
import type { FeedSources, OverviewSearchInput } from '../types'
import {
  activityIssueIds,
  activitySubject,
  breakdownOf,
  expressionOf,
  headlineOf,
  isFreshInstance,
  parseOverviewSearch,
  rankAttention,
  toFeedEntries,
} from '.'

const ISSUE_ID = '6762076c-880a-40ba-ac33-2830f16207d5'
const at = (minute: number) => new Date(Date.UTC(2026, 9, 5, 12, minute))

function activity(kind: string, actorUserId: string | null, minute: number): RecentTriageActivity {
  return {
    id: `${kind}-${minute}`,
    scope: 'project:1',
    itemKind: 'issue',
    itemRef: ISSUE_ID,
    kind,
    actorUserId,
    actorName: actorUserId ? 'Juan Pérez' : null,
    actorImage: null,
    data: null,
    createdAt: at(minute),
  }
}

function review(status: WhiskersReview['status'], verdict: WhiskersReview['verdict']) {
  return {
    id: `r-${status}`,
    owner: 'acme',
    repo: 'web',
    prNumber: 7,
    title: 'Login',
    status,
    verdict,
    createdAt: at(1),
    completedAt: at(5),
  } as WhiskersReview
}

function item(id: string, patch: Partial<ConsoleItem>): ConsoleItem {
  return { id, kind: 'error', at: at(0), ...patch } as ConsoleItem
}

describe('parseOverviewSearch', () => {
  const search = (range?: string) => ({ range }) as OverviewSearchInput

  test('known ranges pass, anything else is the usual week, which needs no mention', () => {
    expect(parseOverviewSearch(search('30d'))).toEqual({ range: '30d' })
    for (const range of ['7d', '1y', undefined]) {
      expect(parseOverviewSearch(search(range)).range).toBeUndefined()
    }
  })
})

describe('toFeedEntries', () => {
  const feed = (
    activity: RecentTriageActivity[],
    reviews: WhiskersReview[] = [],
    known: Partial<FeedSources> = {},
  ) => {
    const titles = new Map([[ISSUE_ID, 'TypeError in checkout']])
    return toFeedEntries({ activity, reviews, titles, patterns: [], projects: [], ...known }, 10)
  }
  const said = ({ person, verb, reference }: ReturnType<typeof feed>[number]) =>
    [person?.name, verb, reference].filter(Boolean).join(' ')

  test('merges decisions and finished reviews newest first', () => {
    const entries = feed(
      [
        activity('resolved', 'u1', 3),
        { ...activity('regressed', null, 9), data: { release: 'a'.repeat(40) } },
      ],
      [review('completed', 'request_changes'), review('running', null)],
    )
    expect(entries.map((entry) => [said(entry), entry.place, entry.subject])).toEqual([
      ['Regressed in aaaaaaa', null, 'TypeError in checkout'],
      ['Requested changes on #7', 'web', 'Login'],
      ['Juan Pérez resolved', null, 'TypeError in checkout'],
    ])
    expect(entries.map((entry) => entry.link)).toEqual([
      { kind: 'issue', issueId: ISSUE_ID },
      { kind: 'review', reviewId: 'r-completed' },
      { kind: 'issue', issueId: ISSUE_ID },
    ])
  })

  test('an assignment says to whom, and taking it away is not an assignment', () => {
    const assigned = (data: Record<string, unknown>) =>
      feed([{ ...activity('assigned', 'u1', 1), data }]).map(said)
    expect(assigned({ assigneeUserId: 'u2', assigneeName: 'Ines Duarte' })).toEqual([
      'Juan Pérez assigned Ines Duarte to',
    ])
    expect(assigned({ assigneeUserId: 'u1', assigneeName: 'Juan Pérez' })).toEqual([
      'Juan Pérez picked up',
    ])
    expect(assigned({ assigneeUserId: null, assigneeName: null })).toEqual([
      'Juan Pérez unassigned',
    ])
  })

  test('a decision on a pull request opens its review', () => {
    const [entry] = feed(
      [{ ...activity('commented', 'u1', 9), scope: 'acme/web', itemKind: 'review', itemRef: '#7' }],
      [review('completed', 'approve')],
    )
    expect(entry).toMatchObject({
      reference: '#7',
      place: 'web',
      subject: 'Login',
      link: { kind: 'review', reviewId: 'r-completed' },
    })
  })

  test('one whose review is no longer at hand has its number, and no page to open', () => {
    const decision = { scope: 'acme/web', itemKind: 'review', itemRef: '#7' } as const
    const [entry] = feed([{ ...activity('done', 'u1', 9), ...decision }])
    expect(entry).toMatchObject({ verb: 'marked done', subject: 'web #7', link: null })
  })

  test('a log pattern is named by what it says and opens its lines, never by its hash', () => {
    const pattern = patternRow({ projectId: '1', hash: 'a1b2c3d4', pattern: 'job <n> timed out' })
    const snoozed = {
      ...activity('snoozed', 'u1', 9),
      itemKind: 'log',
      itemRef: 'a1b2c3d4',
    } as const
    const about = (known: Partial<FeedSources>) => {
      const [entry] = feed([snoozed], [], known)
      return [entry?.verb, entry?.subject, entry?.link]
    }
    expect(about({ patterns: [pattern] })).toEqual([
      'snoozed',
      'job … timed out',
      { kind: 'logs', pattern },
    ])
    const elsewhere = [{ ...pattern, projectId: '2' }]
    const projects = [{ id: '1', name: 'checkout-api' }] as FeedSources['projects']
    expect(about({ patterns: elsewhere, projects })).toEqual([
      'snoozed',
      'A log pattern in checkout-api',
      null,
    ])
    expect(about({})).toEqual(['snoozed', 'A log pattern', null])
  })

  test('an issue nobody can name is one of its project, never its id', () => {
    const nameless = (known: Partial<FeedSources>) =>
      feed([activity('archived', 'u1', 1)], [], { titles: new Map(), ...known })[0]?.subject
    const projects = [{ id: '1', name: 'checkout-api' }] as FeedSources['projects']
    expect(nameless({ projects })).toBe('An issue in checkout-api')
    expect(nameless({})).toBe('An issue')
  })
})

describe('activitySubject', () => {
  test('an issue belongs to its project, a review to its repository', () => {
    expect(activitySubject({ scope: 'project:3' })).toEqual({ projectId: '3' })
    expect(activitySubject({ scope: 'acme/web' })).toEqual({ repository: 'acme/web' })
  })
})

describe('activityIssueIds', () => {
  test('unique issue ids only, never a review ref', () => {
    const reviewActivity = { ...activity('assigned', 'u1', 2), itemKind: 'review', itemRef: '#7' }
    expect(
      activityIssueIds([
        activity('resolved', 'u1', 1),
        activity('archived', 'u1', 2),
        reviewActivity as RecentTriageActivity,
      ]),
    ).toEqual([ISSUE_ID])
  })
})

describe('rankAttention', () => {
  test('alerts, then what came back, spikes, reviews, new issues', () => {
    const ranked = rankAttention([
      item('new', { issue: { badges: ['new'] } as WhiskersIssue }),
      item('review', { kind: 'review' }),
      item('spike', { issue: { badges: ['spiking'] } as WhiskersIssue }),
      item('returned', { issue: { badges: ['new', 'returned', 'spiking'] } as WhiskersIssue }),
      item('alert', { kind: 'alert' }),
      item('regressed', { issue: { badges: ['new', 'regressed'] } as WhiskersIssue }),
    ])
    expect(ranked.map((entry) => entry.id)).toEqual([
      'alert',
      'regressed',
      'returned',
      'spike',
      'review',
      'new',
    ])
  })
})

describe('the hero sentence', () => {
  const issue = (badge: 'new' | 'regressed' | 'returned') =>
    itemOf({ waiting: [issueRow({ badges: [badge] })] })
  const pull = (loopVerdict: 'blocked' | 'needs_human') =>
    itemOf({ pulls: [pullRow({ latest: reviewRow({ loopVerdict }) })] })

  test('counts, then names what they are, loudest first', () => {
    const items = [issue('new'), issue('new'), pull('blocked'), issue('regressed')]
    expect(headlineOf(items.length)).toBe('4 things need you.')
    expect(breakdownOf(items)).toBe('1 regression, 1 blocked pull request, and 2 new issues.')
    expect(expressionOf(items)).toBe('found')
  })

  test('a pull request that only needs a person is not called blocked', () => {
    expect(breakdownOf([pull('needs_human')])).toBe('1 pull request that needs a person.')
  })

  test('issues that were counted but not read are added, their kind is not known', () => {
    expect(breakdownOf([issue('new')], undefined, 40)).toBe('1 new issue and 40 more issues.')
  })

  test('what the archive gave back is named apart from what a fix did not hold', () => {
    expect(breakdownOf([issue('returned'), issue('regressed'), issue('returned')])).toBe(
      '1 regression and 2 issues back from the archive.',
    )
  })

  test('an alert breaks the ring, an empty inbox closes it', () => {
    expect(headlineOf(1)).toBe('One thing needs you.')
    expect(expressionOf([issue('new'), itemOf({ rules: [ruleRow()] })])).toBe('blocker')
    expect(headlineOf(0)).toBe('Nothing needs you.')
    expect(expressionOf([])).toBe('approved')
  })
})

describe('isFreshInstance', () => {
  const worker = (completedReviews: number | undefined, rows = 0) =>
    ({
      activity: { completedReviews },
      stores: [{ table: 'review', rows }],
    }) as WhiskersInstance
  const project = (patch: Partial<WhiskersProject> = {}) =>
    ({ lastEventAt: null, ...patch }) as WhiskersProject

  test('fresh until a review finished or an app was heard from', () => {
    expect(isFreshInstance(worker(0), [])).toBe(true)
    expect(isFreshInstance(worker(1), [])).toBe(false)
    expect(isFreshInstance(worker(0), [project(), project({ lastEventAt: at(1) })])).toBe(false)
    expect(isFreshInstance(worker(0), [project({ lastLogAt: at(1) })])).toBe(false)
  })

  test('a review that failed and a project nothing was sent to leave the guide where it is', () => {
    expect(isFreshInstance(worker(0, 3), [project()])).toBe(true)
  })

  test('unknown is not fresh, and an older worker counts the reviews it holds', () => {
    expect(isFreshInstance(undefined, [])).toBe(false)
    expect(isFreshInstance(worker(0), undefined)).toBe(false)
    expect(isFreshInstance(worker(undefined, 2), [])).toBe(false)
  })
})
