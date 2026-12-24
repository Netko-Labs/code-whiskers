import { describe, expect, test } from 'bun:test'
import type { WhiskersProject, WhiskersProjectKey } from '@/integrations/whiskers'
import {
  filterProjects,
  inScopeOf,
  openIssueWords,
  signalsOf,
  sortProjects,
  stateWords,
} from './utils'

const NOW = new Date('2026-10-06T12:00:00Z')
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000)
const key = (isEnabled: boolean) => ({ isEnabled }) as WhiskersProjectKey
const project = (id: string, patch: Partial<WhiskersProject> = {}): WhiskersProject => ({
  id,
  name: `app-${id}`,
  repository: null,
  createdAt: new Date('2026-10-01T00:00:00Z'),
  keys: [key(true)],
  issues: 0,
  lastEventAt: null,
  ...patch,
})

describe('sortProjects', () => {
  test('recently heard from first, whatever it sent; silent ones sink, newest first', () => {
    const sorted = sortProjects([
      project('1', { createdAt: new Date('2026-09-01') }),
      project('2', { lastEventAt: hoursAgo(50) }),
      project('3', { createdAt: new Date('2026-10-02') }),
      project('4', { lastEventAt: hoursAgo(90), lastSpanAt: hoursAgo(1) }),
    ])
    expect(sorted.map(({ id }) => id)).toEqual(['4', '2', '3', '1'])
  })
})

describe('filterProjects', () => {
  test('matches name, repository or id', () => {
    const projects = [project('12', { repository: 'acme/web' }), project('7', { name: 'api' })]
    expect(filterProjects(projects, 'ACME').map(({ id }) => id)).toEqual(['12'])
    expect(filterProjects(projects, 'api').map(({ id }) => id)).toEqual(['7'])
    expect(filterProjects(projects, ' ')).toHaveLength(2)
  })
})

test('a scope with no project in it shows none, and no scope shows all', () => {
  const projects = [project('1'), project('2')]
  expect(inScopeOf(projects, undefined)).toHaveLength(2)
  expect(inScopeOf(projects, ['2']).map(({ id }) => id)).toEqual(['2'])
  expect(inScopeOf(projects, [])).toEqual([])
})

describe('stateWords', () => {
  test('a project that only sends logs is receiving', () => {
    expect(stateWords(project('1', { lastLogAt: hoursAgo(2) }), NOW)).toBe('Receiving')
  })

  test('quiet says since when, and never is not quiet', () => {
    expect(stateWords(project('1', { lastEventAt: hoursAgo(80) }), NOW)).toBe('Quiet for 3d')
    expect(stateWords(project('1'), NOW)).toBe('Nothing received yet')
  })

  test('the test event of the console does not make an app look alive', () => {
    expect(stateWords(project('1', { issues: 1 }), NOW)).toBe('Only the test event')
    expect(stateWords(project('1', { issues: 1, lastLogAt: hoursAgo(1) }), NOW)).toBe('Receiving')
  })

  test('a project that takes nothing any more says that first', () => {
    const shut = project('1', { keys: [key(false)], lastEventAt: hoursAgo(1) })
    expect(stateWords(shut, NOW)).toBe('Every key disabled')
  })
})

test('a worker that says nothing about logs, traces or open issues claims nothing', () => {
  expect(signalsOf(project('1')).map(({ at }) => at)).toEqual([null, undefined, undefined])
  expect(openIssueWords(project('1'))).toBe('')
  expect(openIssueWords(project('1', { openIssues: 0 }))).toBe('no open issues')
  expect(openIssueWords(project('1', { openIssues: 1 }))).toBe('1 open issue')
  expect(openIssueWords(project('1', { openIssues: 1_204 }))).toBe('1,204 open issues')
})
