import { describe, expect, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import {
  firingsIn,
  foreignOwnerIn,
  isInScope,
  isUnknownScope,
  resolveScope,
  scopeReachOf,
  startingOrganization,
  UNSCOPED,
} from './utils'

function project(id: string, repository: string | null): WhiskersProject {
  return {
    id,
    name: `app-${id}`,
    repository,
    keys: [],
    createdAt: new Date(0),
    issues: 0,
    lastEventAt: null,
  }
}

const PROJECTS = [project('1', 'Acme/Web'), project('2', null), project('3', 'acme/web')]

describe('resolveScope', () => {
  test('no value reads everything', () => {
    expect(resolveScope(null, PROJECTS)).toEqual(UNSCOPED)
  })

  test('a repository reads every project linked to it, whatever the case', () => {
    const scope = resolveScope('acme/web', PROJECTS)
    expect(scope.repository).toBe('acme/web')
    expect(scope.projectIds).toEqual(['1', '3'])
    expect(scope.label).toBe('web')
  })

  test('a repository nothing links to reads no project', () => {
    expect(resolveScope('acme/api', PROJECTS).projectIds).toEqual([])
  })

  test('a project reads that project and inherits its repository', () => {
    const scope = resolveScope('project:1', PROJECTS)
    expect(scope.projectIds).toEqual(['1'])
    expect(scope.repository).toBe('Acme/Web')
    expect(scope.label).toBe('app-1')
  })
})

describe('an organization', () => {
  const linked = [...PROJECTS, project('4', 'other/web')]
  const scope = resolveScope(null, linked, 'acme')

  test('covers its repositories and the projects linked to them, and nothing else', () => {
    expect(scope).toMatchObject({ organization: 'acme', repository: null, label: 'acme' })
    expect(scope.projectIds).toEqual(['1', '3'])
    expect(isInScope(scope, { repository: 'Acme/api' })).toBe(true)
    expect(isInScope(scope, { projectId: '3' })).toBe(true)
    expect(isInScope(scope, { repository: 'other/web', projectId: '4' })).toBe(false)
    expect(isInScope(scope, { projectId: '2' })).toBe(false)
  })

  test('narrows the lists like any other scope', () => {
    expect(scope.value).not.toBeNull()
    expect(resolveScope(null, linked, null)).toEqual(UNSCOPED)
  })

  test('has every alert rule of its own, whichever projects it names', () => {
    const rule = { projectIds: ['4'], organization: 'Acme' }
    expect(isInScope(scope, { alert: rule })).toBe(true)
    expect(isInScope(scope, { alert: { ...rule, organization: 'other' } })).toBe(false)
  })

  test('a repository or a project picked on the page is narrower, and wins', () => {
    expect(resolveScope('acme/api', linked, 'acme')).toEqual({
      ...resolveScope('acme/api', linked),
      picked: 'acme',
    })
    expect(resolveScope('project:4', linked, 'acme')).toEqual(resolveScope('project:4', linked))
  })

  test('that is picked keeps the rules of others out of a project too, unless it is theirs', () => {
    const hasRuleOf = (organization: string, value: string, projectIds: string[] = []) =>
      isInScope(resolveScope(value, linked, 'acme'), { alert: { projectIds, organization } })
    expect(hasRuleOf('Acme', 'project:2')).toBe(true)
    expect(hasRuleOf('other', 'project:2')).toBe(false)
    expect(hasRuleOf('other', 'project:2', ['2'])).toBe(false)
    expect(hasRuleOf('other', 'project:4')).toBe(true)
    expect(hasRuleOf('acme', 'project:4')).toBe(false)
  })
})

test('something new starts with the organization in view, or with the first', () => {
  const projects = [...PROJECTS, project('4', 'other/web')]
  const startsIn = (value: string | null, picked?: string) =>
    startingOrganization(resolveScope(value, projects, picked), [
      { login: 'first' },
      { login: 'Acme' },
      { login: 'other' },
    ])?.login
  expect(startsIn(null)).toBe('first')
  expect(startsIn(null, 'acme')).toBe('Acme')
  expect(startsIn('ACME/web')).toBe('Acme')
  expect(startsIn('project:4', 'acme')).toBe('other')
  expect(startsIn('project:2', 'acme')).toBe('Acme')
  expect(startsIn('project:2')).toBe('first')
  expect(startsIn(null, 'gone')).toBeUndefined()
  expect(startingOrganization(UNSCOPED, [])).toBeUndefined()
})

test('an organization in view is foreign once it is known that the viewer is not in it', () => {
  const own = [{ login: 'Acme' }]
  const ownerOf = (value: string | null, organization: string | null = null) =>
    foreignOwnerIn(resolveScope(value, PROJECTS, organization), own)
  expect([ownerOf(null), ownerOf('acme/web'), ownerOf(null, 'acme')]).toEqual([null, null, null])
  expect(ownerOf('other/web')).toBe('other')
  expect(ownerOf(null, 'other')).toBe('other')
  // A project nobody linked is seen as the organization picked beside it sees it.
  expect(ownerOf('project:2')).toBeNull()
  expect(ownerOf('project:2', 'other')).toBe('other')
  expect(foreignOwnerIn(resolveScope('other/web', PROJECTS), undefined)).toBeUndefined()
  expect(foreignOwnerIn(UNSCOPED, undefined)).toBeNull()
})

describe('scopeReachOf', () => {
  const unlinked = resolveScope('acme/api', PROJECTS)

  test('a repository is only said to have no project once the projects were read', () => {
    expect(scopeReachOf(unlinked, { data: PROJECTS, isError: false })).toBe('none')
    expect(scopeReachOf(unlinked, { data: undefined, isError: false })).toBe('resolving')
    expect(scopeReachOf(unlinked, { data: undefined, isError: true })).toBe('failed')
  })

  test('a project that was deleted covers nothing', () => {
    const known = { data: PROJECTS, isError: false }
    expect(scopeReachOf(resolveScope('project:1', PROJECTS), known)).toBe('ready')
    expect(scopeReachOf(resolveScope('project:99', PROJECTS), known)).toBe('none')
  })

  test('only that is gone: a repository or an organization without a project has its reviews', () => {
    expect(resolveScope('project:99', PROJECTS).isGone).toBe(true)
    expect(resolveScope('project:1', PROJECTS).isGone).toBe(false)
    expect(unlinked.isGone).toBe(false)
    expect(resolveScope(null, PROJECTS, 'empty-org').isGone).toBe(false)
  })

  test('nothing is called gone before the projects were read', () => {
    expect(resolveScope('project:99', undefined).isGone).toBe(false)
    expect(resolveScope('project:99', []).isGone).toBe(true)
  })

  test('an organization waits for the projects that say what it covers', () => {
    const pending = { data: undefined, isError: false }
    expect(scopeReachOf(resolveScope(null, [], 'acme'), pending)).toBe('resolving')
  })

  test('everything, and a single project, need no projects to be known', () => {
    const pending = { data: undefined, isError: false }
    expect(scopeReachOf(UNSCOPED, pending)).toBe('ready')
    expect(scopeReachOf(resolveScope('project:1', []), pending)).toBe('ready')
  })
})

describe('isUnknownScope', () => {
  const connected = {
    repositories: [{ owner: 'Acme', name: 'web' }],
    organizations: [{ login: 'Acme' }],
  }
  const isUnknown = (value: string | null, organization?: string, places = connected) =>
    isUnknownScope(resolveScope(value, PROJECTS, organization), places)

  test('a repository or an organization GitHub did not connect, however it is spelled', () => {
    expect(isUnknown('acme/renamed')).toBe(true)
    expect(isUnknown('web')).toBe(true)
    expect(isUnknown('ACME/web')).toBe(false)
    expect(isUnknown(null, 'someone')).toBe(true)
    expect(isUnknown(null, 'acme')).toBe(false)
    expect(isUnknown(null)).toBe(false)
  })

  test('a linked project vouches for it', () => {
    const none = { repositories: [], organizations: [] }
    expect(isUnknown('acme/web', undefined, none)).toBe(false)
    expect(isUnknown(null, 'acme', none)).toBe(false)
    expect(isUnknown('project:1', undefined, none)).toBe(false)
  })

  test('nothing is called unknown before both lists were read', () => {
    const scope = resolveScope('acme/renamed', PROJECTS)
    expect(isUnknownScope(scope, { ...connected, repositories: undefined })).toBe(false)
    expect(isUnknownScope(scope, { ...connected, organizations: undefined })).toBe(false)
  })
})

describe('isInScope', () => {
  const scope = resolveScope('acme/web', PROJECTS)

  test('matches a review by repository', () => {
    expect(isInScope(scope, { repository: 'ACME/web' })).toBe(true)
    expect(isInScope(scope, { repository: 'acme/api' })).toBe(false)
  })

  test('matches an error by its linked project', () => {
    expect(isInScope(scope, { projectId: '3' })).toBe(true)
    expect(isInScope(scope, { projectId: '2' })).toBe(false)
  })

  test('an alert counts for any project it watches, and for all of its organization', () => {
    const watching = (projectIds: string[], organization = 'Acme') => ({
      projectId: projectIds[0],
      alert: { projectIds, organization },
    })
    expect(isInScope(scope, watching(['2', '3']))).toBe(true)
    expect(isInScope(scope, watching(['2']))).toBe(false)
    expect(isInScope(scope, watching([]))).toBe(true)
    expect(isInScope(scope, watching([], 'other'))).toBe(false)
  })

  test('a rule for the whole organization watches a project without a repository, not one that is gone', () => {
    const everywhere = { alert: { projectIds: [], organization: 'Acme' } }
    expect(isInScope(resolveScope('project:2', PROJECTS), everywhere)).toBe(true)
    expect(isInScope(resolveScope('project:99', undefined), everywhere)).toBe(true)
    expect(isInScope(resolveScope('project:99', PROJECTS), everywhere)).toBe(false)
  })

  test('what is an organization’s as a whole counts in each of its places, and in no other', () => {
    const isIn = (organization: string, value: string | null, picked: string | null = null) =>
      isInScope(resolveScope(value, PROJECTS, picked), { organization })
    expect(isIn('ACME', null, 'acme')).toBe(true)
    expect(isIn('other', null, 'acme')).toBe(false)
    expect(isIn('acme', 'acme/api')).toBe(true)
    expect(isIn('acme', 'project:1')).toBe(true)
    expect(isIn('other', 'project:1')).toBe(false)
    expect(isIn('other', 'project:2')).toBe(true)
    expect(isIn('other', 'project:2', 'acme')).toBe(false)
    expect(isIn('acme', 'project:99')).toBe(false)
  })

  test('everything is in the unscoped view', () => {
    expect(isInScope(UNSCOPED, { projectId: '2', repository: null })).toBe(true)
  })
})

test('alerts are asked for by whose rules sent them, or by what they are about', () => {
  const place = (value: string | null, picked?: string) =>
    firingsIn(resolveScope(value, PROJECTS, picked))
  expect(place(null)).toEqual({})
  expect(place(null, 'acme')).toEqual({ organization: 'acme' })
  expect(place('acme/web')).toEqual({ repository: 'acme/web', projectIds: ['1', '3'] })
  expect(place('project:2', 'acme')).toEqual({ organization: 'acme', projectIds: ['2'] })
})
