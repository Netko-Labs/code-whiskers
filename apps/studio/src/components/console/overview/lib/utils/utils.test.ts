import { describe, expect, test } from 'bun:test'
import type { RecentTriageActivity } from '@/integrations/studio-api'
import type {
  WhiskersInstance,
  WhiskersIssue,
  WhiskersProject,
  WhiskersReview,
} from '@/integrations/whiskers'
import type { ConsoleItem } from '../../../shared/console-model'
import type { OverviewSearchInput } from '../types'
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

  test('known ranges pass, anything else falls back to a week', () => {
    expect(parseOverviewSearch(search('30d'))).toEqual({ range: '30d' })
    expect(parseOverviewSearch(search('1y'))).toEqual({ range: '7d' })
    expect(parseOverviewSearch(search())).toEqual({ range: '7d' })
  })
})

describe('toFeedEntries', () => {
  const feed = (activity: RecentTriageActivity[], reviews: WhiskersReview[] = []) =>
    toFeedEntries({ activity, reviews, titles: new Map([[ISSUE_ID, 'TypeError in checkout']]) }, 10)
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
    expect(entries.map((entry) => [said(entry), entry.subject])).toEqual([
      ['Regressed in aaaaaaa', 'TypeError in checkout'],
      ['Requested changes on #7', 'web · Login'],
      ['Juan Pérez resolved', 'TypeError in checkout'],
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
      subject: 'web #7',
      link: { kind: 'review', reviewId: 'r-completed' },
    })
  })

  test('an issue whiskers no longer has keeps its short id', () => {
    const [entry] = toFeedEntries(
      { activity: [activity('archived', 'u1', 1)], reviews: [], titles: new Map() },
      5,
    )
    expect(entry?.subject).toBe('issue 6762076c')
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
    item(badge, { issue: { badges: [badge] } as WhiskersIssue })

  test('counts, then names what they are, loudest first', () => {
    const items = [
      issue('new'),
      issue('new'),
      item('pr', { kind: 'review', badge: 'REVIEW' }),
      issue('regressed'),
    ]
    expect(headlineOf(items.length)).toBe('4 things need you.')
    expect(breakdownOf(items)).toBe('1 regression, 1 blocked pull request, and 2 new issues.')
    expect(expressionOf(items)).toBe('found')
  })

  test('what the archive gave back is named apart from what a fix did not hold', () => {
    expect(breakdownOf([issue('returned'), issue('regressed'), issue('returned')])).toBe(
      '1 regression and 2 issues back from the archive.',
    )
  })

  test('an alert breaks the ring, an empty inbox closes it', () => {
    expect(headlineOf(1)).toBe('One thing needs you.')
    expect(expressionOf([issue('new'), item('rule', { kind: 'alert' })])).toBe('blocker')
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
