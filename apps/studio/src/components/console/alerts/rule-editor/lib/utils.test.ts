import { describe, expect, test } from 'bun:test'
import type { AlertRule, AlertRuleInput } from '@/integrations/alerts-api'
import type { Integration, Organization } from '@/integrations/studio-api'
import type {
  WhiskersProject,
  WhiskersProjectEnvironments,
  WhiskersRelease,
} from '@/integrations/whiskers'
import { resolveScope, UNSCOPED } from '../../../shared/console-scope'
import type { RuleDraft, RuleEditorSearchInput } from './types'
import {
  draftFromRule,
  draftFromTemplate,
  draftReducer,
  draftToEdit,
  followed,
  inputFromDraft,
  isSameDraft,
  namesOfDraft,
  newRuleDraft,
  parseRuleEditorSearch,
  patchOf,
  previewInputOf,
  problemsOf,
  standingProblems,
  suggestionsOf,
  unreachableReason,
  windowOptions,
} from './utils'
import { EMPTY_DRAFT } from './values'

const draft = (overrides: Partial<RuleDraft> = {}): RuleDraft => ({
  ...EMPTY_DRAFT,
  installationId: 42,
  ...overrides,
})
const destinations = [{ id: 'd1', name: '#ops', installationId: 42 }] as Integration[]

describe('draftReducer', () => {
  test('triggers follow the combination rule', () => {
    const both = draftReducer(draft(), { kind: 'toggle-trigger', trigger: 'issue_regressed' })
    expect(both.triggers).toEqual(['new_issue', 'issue_regressed'])
    expect(
      draftReducer(both, { kind: 'toggle-trigger', trigger: 'review_failed' }).triggers,
    ).toEqual(['review_failed'])
  })

  test('another organization has other projects and destinations', () => {
    const chosen = draft({
      isAnyProject: false,
      projectIds: ['7'],
      notifyAll: false,
      destinationIds: ['d1'],
    })
    expect(draftReducer(chosen, { kind: 'move-to', installationId: 43 })).toMatchObject({
      installationId: 43,
      isAnyProject: true,
      projectIds: [],
      notifyAll: true,
      destinationIds: [],
    })
  })
})

describe('problemsOf', () => {
  test('a rule is ready without a name: it is called after what it does', () => {
    expect(problemsOf(draft(), destinations)).toEqual({})
    expect(inputFromDraft(draft(), 'New issues')?.name).toBe('New issues')
    expect(inputFromDraft(draft({ name: ' Checkout ' }), 'New issues')?.name).toBe('Checkout')
  })

  test('emptying the project list is a mistake to fix, never every project', () => {
    const once = draftReducer(draft({ isAnyProject: false }), {
      kind: 'toggle-project',
      projectId: '7',
    })
    const emptied = draftReducer(once, { kind: 'toggle-project', projectId: '7' })
    expect(problemsOf(once, destinations)).toEqual({})
    expect(problemsOf(emptied, destinations).projects).toBeString()
    expect(inputFromDraft(emptied, 'Rule')).toBeNull()
  })

  test('a count is asked for only by a rule that counts', () => {
    const blank = { threshold: ' ' }
    expect(problemsOf(draft(blank), destinations)).toEqual({})
    const spike = { ...blank, triggers: ['issue_frequency' as const] }
    expect(problemsOf(draft(spike), destinations).threshold).toBe('Say how many it takes.')
    expect(problemsOf(draft({ ...spike, threshold: '1.5' }), destinations).threshold).toMatch(
      /whole number/,
    )
  })

  test('nobody chosen is a problem only when there is somebody to choose', () => {
    const nobody = draft({ notifyAll: false })
    expect(problemsOf(nobody, destinations).destinations).toBeString()
    expect(problemsOf(nobody, [])).toEqual({})
    expect(problemsOf(nobody, undefined)).toEqual({})
  })

  test('a rule that opens with nobody to tell says so before anyone tries to save it', () => {
    const orphan = problemsOf(draft({ notifyAll: false }), destinations)
    const emptied = problemsOf(draft({ notifyAll: false, triggers: [] }), destinations)
    expect(standingProblems(emptied, orphan)).toEqual({ destinations: expect.any(String) })
    expect(standingProblems(emptied, {})).toEqual({})
    expect(standingProblems(problemsOf(draft(), destinations), orphan)).toEqual({})
  })
})

test('a window lets one minute more through than it has, and a count past that is never reached', () => {
  const waitingFor = (threshold: string) => draft({ threshold, windowMinutes: 5 })
  expect(unreachableReason(waitingFor('3600'), 600)).toBeNull()
  expect(unreachableReason(waitingFor('3601'), 600)).toBe(
    'At most 3,600 errors from one project get through in 5 minutes, so this will never fire.',
  )
  expect(unreachableReason(waitingFor('3601'), undefined)).toBeNull()
  expect(unreachableReason(waitingFor(''), 600)).toBeNull()
})

test('a review rule does not keep filters it cannot use', () => {
  const input = inputFromDraft(
    draft({
      triggers: ['needs_human'],
      environment: 'production',
      release: '2',
      minLevel: 'error',
    }),
    'Rule',
  )
  expect(input).toMatchObject({ environment: null, release: null, minLevel: null })
})

describe('previewInputOf', () => {
  test('counts the condition only: renaming or re-routing does not recount', () => {
    const plain = previewInputOf(draft())
    expect(plain).toEqual(previewInputOf(draft({ name: 'b', notifyAll: false })))
  })

  test('nothing to count while the condition is incomplete', () => {
    expect(previewInputOf(draft({ triggers: ['error_rate'], threshold: '' }))).toBeNull()
  })
})

test('a name nobody chose changes with the rule, a chosen one never does', () => {
  const at = (threshold: number) => `An issue over ${threshold} events in 5 minutes`
  const counting = draft({ triggers: ['issue_frequency'], threshold: '10', windowMinutes: 5 })
  const raised = (name: string) => {
    const rule = { ...inputFromDraft(counting, name), id: 'r1' } as AlertRule
    return inputFromDraft({ ...draftToEdit(rule, []), threshold: '30' }, at(30))?.name
  }
  expect(raised(at(10))).toBe(at(30))
  expect(raised('Checkout is down')).toBe('Checkout is down')
})

test('undoing a change leaves nothing to save, whatever order it was undone in', () => {
  const saved = draft({ isAnyProject: false, projectIds: ['1', '2'] })
  expect(isSameDraft({ ...saved, projectIds: ['2', '1'] }, saved)).toBe(true)
  expect(isSameDraft({ ...saved, projectIds: ['2'] }, saved)).toBe(false)
  expect(isSameDraft({ ...saved, isAnyProject: true }, saved)).toBe(false)
})

describe('a rule someone else changes while it is open here', () => {
  const stored = draft({ triggers: ['issue_frequency'], threshold: '10' })
  const opened = { draft: stored, base: stored, stored }

  test('shows what it says now, with nothing to save', () => {
    const editing = followed(opened, { ...stored, threshold: '500' })
    expect(editing.draft.threshold).toBe('500')
    expect(isSameDraft(editing.draft, editing.base)).toBe(true)
    expect(followed(editing, { ...stored, threshold: '500' })).toBe(editing)
  })

  test('keeps what was typed here, and nothing else, as an edit', () => {
    const typing = { ...opened, draft: { ...stored, environment: 'staging' } }
    const editing = followed(typing, { ...stored, threshold: '900', environment: 'production' })
    expect(editing.draft).toMatchObject({ threshold: '900', environment: 'staging' })
    expect(editing.base).toMatchObject({ threshold: '900', environment: 'production' })
  })
})

describe('patchOf', () => {
  const rule = {
    ...inputFromDraft(draft({ isAnyProject: false, projectIds: ['1', '2'] }), 'New issues'),
    id: 'r1',
  } as AlertRule
  const patchFrom = (change: Partial<RuleDraft>) =>
    patchOf(rule, inputFromDraft({ ...draftFromRule(rule), ...change }, '') as AlertRuleInput)

  test('sends what was changed, so nobody else’s change is undone with it', () => {
    expect(patchFrom({ environment: ' staging ' })).toEqual({ environment: 'staging' })
    expect(patchFrom({ projectIds: ['2', '1'] })).toEqual({})
  })

  test('sends what a new trigger brings with it', () => {
    const counting = { triggers: ['issue_frequency' as const], threshold: '20' }
    expect(patchFrom(counting)).toEqual({ triggers: ['issue_frequency'], threshold: 20 })
  })
})

test('namesOfDraft: a list that did not load is not "nobody"', () => {
  expect(namesOfDraft(draft(), undefined, undefined).destinations).toEqual([
    'every destination it has',
  ])
  expect(namesOfDraft(draft(), [], []).destinations).toEqual([])
  expect(namesOfDraft(draft({ isAnyProject: false }), [], []).projects).toBeNull()
})

test('a window made elsewhere stays one of the options', () => {
  expect(windowOptions(45)).toContain(45)
  expect(windowOptions(60).filter((minutes) => minutes === 60)).toHaveLength(1)
})

test('an environment is suggested without a release, and before anything was sent from it', () => {
  const release = (projectId: string, version: string, place: string) =>
    ({ projectId, release: version, environments: [{ name: place }] }) as WhiskersRelease
  const report = (projectId: string, ...environments: string[]) =>
    ({ projectId, environments }) as WhiskersProjectEnvironments
  const suggested = (watched: Partial<RuleDraft>) =>
    suggestionsOf(
      [release('7', '1.4.0', 'canary'), release('8', '2.0.0', 'elsewhere')],
      [report('7', 'production', 'worker'), report('8', 'beta', 'production')],
      draft(watched),
    )
  const watched = suggested({ isAnyProject: false, projectIds: ['7'] })
  expect(watched.environments).toEqual(['production', 'worker', 'canary', 'staging', 'development'])
  expect(watched.releases).toEqual(['1.4.0'])
  expect(suggested({ isAnyProject: true }).environments.slice(0, 4)).toEqual([
    'beta',
    'production',
    'worker',
    'canary',
  ])
})

describe('templates and search', () => {
  test('a template prefills the spike rule', () => {
    expect(draftFromTemplate('spike')).toMatchObject({
      triggers: ['issue_frequency'],
      threshold: '100',
      windowMinutes: 60,
    })
    expect(draftFromTemplate(undefined)).toEqual(EMPTY_DRAFT)
  })

  test('what an address starts a rule with is a template there is and a project’s id', () => {
    const search = (raw: object) => parseRuleEditorSearch(raw as RuleEditorSearchInput)
    expect(search({ template: 'regressions', project: 7 })).toEqual({
      template: 'regressions',
      project: '7',
    })
    expect(search({ template: 'nope' })).toEqual({})
  })
})

describe('a new rule', () => {
  const orgs = [
    { installationId: 1, login: 'acme' },
    { installationId: 2, login: 'other' },
  ] as Organization[]
  const project = (id: string, repository: string | null) =>
    ({ id, name: `app-${id}`, repository }) as WhiskersProject
  const projects = [
    project('7', 'Other/web'),
    project('8', 'other/web'),
    project('9', 'gone/web'),
    project('5', null),
  ]
  const startedIn = (value: string | null, picked?: string, known = projects) =>
    newRuleDraft('new-issues', resolveScope(value, known, picked), known, orgs)

  test('for one project or repository watches just that, for whoever owns it', () => {
    expect(startedIn('project:7')).toMatchObject({
      isAnyProject: false,
      projectIds: ['7'],
      installationId: 2,
      environment: 'production',
    })
    expect(startedIn('other/web')).toMatchObject({ projectIds: ['7', '8'], installationId: 2 })
    expect(startedIn('project:5', 'other')).toMatchObject({ projectIds: ['5'], installationId: 2 })
  })

  test('starts on every project of the organization that is picked, or of the first', () => {
    expect(startedIn(null, 'other')).toMatchObject({ isAnyProject: true, installationId: 2 })
    expect(startedIn(null)).toMatchObject({ isAnyProject: true, installationId: 1 })
    expect(newRuleDraft(undefined, UNSCOPED, projects, [])).toBeNull()
  })

  test('for a repository it cannot name the projects of is for all of its organization', () => {
    const many = Array.from({ length: 21 }, (_, index) => project(`${index}`, 'other/web'))
    const isAll = { isAnyProject: true, projectIds: [], installationId: 2 }
    expect(startedIn('other/docs')).toMatchObject(isAll)
    expect(startedIn('other/web', undefined, many)).toMatchObject(isAll)
    expect(startedIn('other/web', undefined, many.slice(1))?.projectIds).toHaveLength(20)
  })

  test('for a project that is gone, or nobody’s here, is left to choose', () => {
    const toChoose = { isAnyProject: false, projectIds: [], installationId: 1 }
    expect(startedIn('project:99')).toMatchObject(toChoose)
    expect(startedIn('project:9')).toMatchObject(toChoose)
  })
})
