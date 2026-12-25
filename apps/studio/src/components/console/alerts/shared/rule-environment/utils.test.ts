import { describe, expect, test } from 'bun:test'
import type { AlertRule } from '@/integrations/alerts-api'
import type { WhiskersProject, WhiskersProjectEnvironments } from '@/integrations/whiskers'
import { ruleRow } from '../../../shared/console-fixtures'
import { anyEnvironment, environmentNote, ownRules, quietRules, quietSentence } from './utils'

const project = (id: string, repository: string | null) =>
  ({ id, name: id, repository }) as WhiskersProject

const WEB = project('web', 'Acme/web')
const API = project('api', 'acme/api')
const HIVE = project('hive', 'umbrella/hive')
const CRON = project('cron', null)
const NEW = project('new', 'acme/new')
const PROJECTS = [WEB, API, HIVE, CRON, NEW]

/** The event "Send a test event" makes: tagged `test`, and no app's. */
const OURS = Symbol('the console’s own')
type Reports = Record<string, (string | null | typeof OURS)[]>

/** What each project's stored events name; null is an event that names nothing. */
const reportsOf = (reports: Reports) =>
  new Map<string, WhiskersProjectEnvironments>(
    Object.entries(reports).map(([projectId, names]) => {
      const appEnvironments = names.filter((name) => typeof name === 'string')
      const environments = [...appEnvironments, ...(names.includes(OURS) ? ['test'] : [])]
      return [
        projectId,
        { projectId, environments, appEnvironments, hasUnnamed: names.includes(null) },
      ]
    }),
  )

const noteOf = (rule: Partial<AlertRule>, reports: Reports, projects = PROJECTS) =>
  environmentNote(
    ruleRow({ environment: 'production', projectIds: ['web'], ...rule }),
    projects,
    reportsOf(reports),
  )

describe('environmentNote', () => {
  test('names what does come in instead', () => {
    expect(noteOf({}, { web: ['prod'] })).toBe(
      'No stored event came from production, only from prod.',
    )
    expect(noteOf({}, { web: ['staging', 'dev', 'prod', 'live'] })).toBe(
      'No stored event came from production, only from dev, live, and 2 more.',
    )
  })

  test('an environment is spelled as it is sent, capitals and all', () => {
    expect(noteOf({}, { web: ['Production'] })).toContain('only from Production')
    expect(noteOf({ environment: 'Production' }, { web: ['Production'] })).toBeNull()
  })

  test('events that name none are neither forgotten nor given a name', () => {
    expect(noteOf({}, { web: ['prod', null] })).toBe(
      'No stored event came from production, only from prod. Some name no environment.',
    )
    expect(noteOf({}, { web: [null] })).toBe(
      'No stored event came from production: none names an environment.',
    )
  })

  test('says nothing of a rule that has none, or that is about reviews', () => {
    const reports = { web: ['prod'] }
    expect(noteOf({ environment: null }, reports)).toBeNull()
    expect(noteOf({ triggers: ['needs_human'] }, reports)).toBeNull()
    expect(noteOf({ triggers: ['error_rate'] }, reports)).not.toBeNull()
  })

  test('goes with the first event from there, from whichever project it watches', () => {
    expect(noteOf({}, { web: ['prod', 'production'] })).toBeNull()
    const both = { projectIds: ['web', 'api'] }
    expect(noteOf(both, { web: ['prod'], api: ['production'] })).toBeNull()
    expect(noteOf(both, { web: ['prod'], api: ['staging'] })).toContain(
      'only from prod and staging',
    )
  })

  test('a rule for all projects compares with all of its organization’s, and with nobody’s', () => {
    const all = { projectIds: [] }
    const reports = { web: ['prod'], api: [], new: [], cron: ['staging'], hive: ['production'] }
    expect(noteOf(all, reports)).toContain('only from prod and staging')
    expect(noteOf({ ...all, organization: 'umbrella' }, reports)).toBeNull()
    expect(noteOf(all, { ...reports, cron: ['production'] })).toBeNull()
  })

  test('claims nothing while one of its projects is unknown', () => {
    const both = { projectIds: ['web', 'api'] }
    expect(noteOf(both, { web: ['prod'] })).toBeNull()
    expect(noteOf(both, { web: ['prod'], api: ['prod'] }, [WEB])).toBeNull()
    expect(noteOf({ projectIds: [] }, { web: ['prod'], api: [] })).toBeNull()
  })

  test('claims nothing before an app has reported, whatever the console sent for it', () => {
    expect(noteOf({ projectIds: ['new'] }, { new: [] })).toBeNull()
    expect(noteOf({ projectIds: ['new'] }, { new: [OURS] })).toBeNull()
  })

  test('nor once the events of the app are deleted by age, and only the console’s is left', () => {
    expect(noteOf({}, { web: [] })).toBeNull()
    expect(noteOf({}, { web: [OURS] })).toBeNull()
  })

  test('never names the console’s own event as a place an app reports from', () => {
    expect(noteOf({}, { web: ['prod', OURS] })).toBe(
      'No stored event came from production, only from prod.',
    )
    expect(noteOf({}, { web: ['prod', 'test', OURS] })).toContain('only from prod and test')
  })

  test('a rule for test has one to show for it, whoever sent that', () => {
    expect(noteOf({ environment: 'test' }, { web: ['prod'] })).not.toBeNull()
    expect(noteOf({ environment: 'test' }, { web: ['prod', OURS] })).toBeNull()
  })
})

const DEFAULT = ruleRow({
  name: 'web: new or regressed in production',
  environment: 'production',
  projectIds: ['web'],
  state: 'armed',
})

describe('quietRules', () => {
  const quiet = (from: string | null, rules: AlertRule[], reported: string[] = []) =>
    quietRules(WEB, from, rules, reported)

  test('are all that watch the project, when none looks where the error came from', () => {
    const everywhere = ruleRow({ id: 'all', environment: 'live', state: 'waiting' })
    const others = [
      ruleRow({ id: 'api', projectIds: ['api'] }),
      ruleRow({ id: 'reviews', triggers: ['needs_human'] }),
      ruleRow({ id: 'away', organization: 'umbrella' }),
      ruleRow({ id: 'muted', state: 'muted' }),
    ]
    expect(quiet('prod', [DEFAULT, everywhere, ...others])).toEqual([DEFAULT, everywhere])
    expect(quiet(null, [DEFAULT])).toEqual([DEFAULT])
  })

  test('are none once one of them hears it, or is only waiting for its own', () => {
    expect(quiet('production', [DEFAULT])).toEqual([])
    expect(quiet('prod', [DEFAULT, ruleRow({ id: 'all', state: 'armed' })])).toEqual([])
    expect(quiet('staging', [DEFAULT], ['production', 'staging'])).toEqual([])
    expect(quiet('prod', [])).toEqual([])
  })

  test('say what they look at instead', () => {
    expect(quietSentence([DEFAULT])).toBe(
      'The alert rule watches production, so it stays quiet about this one.',
    )
    expect(quietSentence([DEFAULT, { ...DEFAULT, environment: 'live' }])).toBe(
      'The alert rules watch production and live, so they stay quiet about this one.',
    )
  })

  test('change with one press only where that changes nothing for another project', () => {
    const second = { ...DEFAULT, installationId: 2 }
    const everywhere = { ...DEFAULT, projectIds: [] }
    expect(ownRules([DEFAULT, second])).toEqual([DEFAULT, second])
    expect(ownRules([DEFAULT, everywhere])).toEqual([DEFAULT])
    expect(ownRules([everywhere, { ...DEFAULT, projectIds: ['web', 'api'] }])).toEqual([])
    expect(ownRules([DEFAULT, { ...DEFAULT, environment: 'live' }])).toEqual([])
  })
})

test('a rule that watches any environment stops naming the one it had, and can go back', () => {
  const environment = 'production'
  expect(anyEnvironment(DEFAULT)).toEqual({
    next: { environment: null, name: 'web: new or regressed' },
    before: { environment, name: DEFAULT.name },
  })
  expect(anyEnvironment({ environment, name: 'New issues in web, production' }).next.name).toBe(
    'New issues in web',
  )
  for (const name of ['Wake me up', 'production', ', production']) {
    expect(anyEnvironment({ environment, name })).toEqual({
      next: { environment: null },
      before: { environment },
    })
  }
})
