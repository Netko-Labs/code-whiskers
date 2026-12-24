import { describe, expect, test } from 'bun:test'
import type { WhiskersReleaseCommit, WhiskersReleaseDetail } from '@/integrations/whiskers'
import {
  commitPreviewOf,
  issueTotalsOf,
  outcomeSentence,
  quietSentence,
  totalsLabel,
  uniqueById,
  whereSentence,
} from './utils'

const statsOf = (patch: Partial<WhiskersReleaseDetail['stats']>) => ({
  stats: { events: 0, issues: 0, users: 0, newIssues: 0, ...patch },
})

describe('outcomeSentence', () => {
  const says = (patch: Partial<WhiskersReleaseDetail['stats']>) => outcomeSentence(statsOf(patch))

  test('answers whether it broke something, and how much of that is left', () => {
    expect(says({})).toBe('Nothing new broke in it.')
    expect(says({ newIssues: 1, openNewIssues: 1 })).toBe('It brought 1 new issue, still open.')
    expect(says({ newIssues: 3, openNewIssues: 3 })).toBe(
      'It brought 3 new issues, all still open.',
    )
    expect(says({ newIssues: 3, openNewIssues: 2 })).toBe('It brought 3 new issues, 2 still open.')
    expect(says({ newIssues: 3, openNewIssues: 0 })).toBe(
      'It brought 3 new issues, none still open.',
    )
  })

  test('a worker that does not count what is open says nothing about it', () => {
    expect(says({ newIssues: 3 })).toBe('It brought 3 new issues.')
  })

  test('what came back leads', () => {
    expect(says({ openRegressedIssues: 2 })).toBe('2 issues came back in it.')
    expect(says({ openRegressedIssues: 1, newIssues: 2, openNewIssues: 1 })).toBe(
      '1 issue came back in it, and it brought 2 new issues, 1 still open.',
    )
  })
})

describe('whereSentence', () => {
  const place = (name: string, isCurrent: boolean) => ({
    name,
    isCurrent,
    deployedAt: null,
    count: 1,
  })

  test('says where it is live and where it was', () => {
    expect(
      whereSentence({ environments: [place('production', true), place('staging', false)] }),
    ).toBe('Live in production, was in staging.')
    expect(whereSentence({ environments: [] })).toContain('No deploy')
  })
})

test('what a release did not do to the issues is one sentence', () => {
  expect(quietSentence([])).toBeNull()
  expect(quietSentence(['resolved'])).toBe('No issue was resolved with it.')
  expect(quietSentence(['regressed', 'resolved'])).toBe(
    'No issue came back in it and none was resolved with it.',
  )
  expect(quietSentence(['new', 'regressed', 'resolved'])).toBe(
    'No issue was first seen in it, none came back in it, and none was resolved with it.',
  )
})

describe('what a list says about itself', () => {
  test('its total, and how much of it is still open', () => {
    expect(totalsLabel({ total: 3, open: 2 })).toBe('3 issues, 2 still open')
    expect(totalsLabel({ total: 1, open: 1 })).toBe('1 issue, still open')
    expect(totalsLabel({ total: 4, open: 4 })).toBe('4 issues, all still open')
    expect(totalsLabel({ total: 4, open: 0 })).toBe('4 issues, none still open')
    expect(totalsLabel({ total: 1 })).toBe('1 issue')
  })

  test('a worker that sends no totals is counted from what it sent', () => {
    const detail = {
      ...statsOf({ newIssues: 2 }),
      newIssues: [],
      regressedIssues: [{ id: 'a' }],
      resolvedIssues: [{ id: 'b' }, { id: 'c' }],
    } as unknown as WhiskersReleaseDetail
    expect(issueTotalsOf(detail, 'new').total).toBe(2)
    expect(issueTotalsOf(detail, 'regressed').total).toBe(1)
    expect(issueTotalsOf(detail, 'resolved').total).toBe(2)
  })

  test('a row that moved between two pages is drawn once', () => {
    expect(uniqueById([{ id: 'a' }, { id: 'b' }, { id: 'a' }]).map((row) => row.id)).toEqual([
      'a',
      'b',
    ])
  })
})

test('the commit preview never hides a suspect', () => {
  const commits = Array.from({ length: 14 }, (_, index) => ({
    sha: `${index}`,
    suspectIssueIds: index === 12 ? ['issue'] : [],
  })) as unknown as WhiskersReleaseCommit[]
  expect(commitPreviewOf(commits).map((commit) => commit.sha)).toEqual([
    ...Array.from({ length: 10 }, (_, index) => `${index}`),
    '12',
  ])
})
