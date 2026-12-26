import { describe, expect, test } from 'bun:test'
import { type AlertRule, alertRulesQuery } from '@/integrations/alerts-api'
import {
  type Integration,
  integrationsQuery,
  type Organization,
  organizationsQuery,
} from '@/integrations/studio-api'
import { whiskersProjectsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import type { WatchedProject } from './lib'
import { ProjectAlerts } from './project-alerts'

const PROJECT = { id: '7', name: 'web', repository: 'acme/web' }
const ACME = { installationId: 1, login: 'acme', name: 'Acme' } as Organization
const OPS = {
  id: 'ops',
  installationId: 1,
  organization: 'acme',
  kind: 'slack',
  name: '#ops',
  urlHost: 'hooks.slack.com',
  lastDeliveredAt: null,
  lastError: null,
} as Integration
const RULE = {
  id: 'rule-1',
  installationId: 1,
  organization: 'acme',
  name: 'web: new or regressed in production',
  triggers: ['new_issue', 'issue_regressed'],
  projectIds: ['7'],
  environment: 'production',
  minLevel: null,
  release: null,
  threshold: 1,
  windowMinutes: 5,
  notifyAll: true,
  destinationIds: [],
  actionIntervalMinutes: 30,
  state: 'waiting',
} as unknown as AlertRule

type World = {
  project?: WatchedProject
  orgs?: Organization[]
  rules?: AlertRule[] | 'failed'
  places?: Integration[]
  search?: string
}

const draw = ({
  project = PROJECT,
  orgs = [ACME],
  rules = [RULE],
  places = [],
  search,
}: World = {}) =>
  renderPage(<ProjectAlerts project={project} isTelemetry={false} />, {
    search,
    seed: (queryClient) => {
      queryClient.setQueryData(organizationsQuery().queryKey, orgs)
      queryClient.setQueryData(integrationsQuery().queryKey, places)
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [])
      const { queryKey } = alertRulesQuery()
      if (rules === 'failed') failRead(queryClient, queryKey)
      else queryClient.setQueryData(queryKey, rules)
    },
  })

describe('the end of a setup', () => {
  test('a rule with nobody to tell asks for its first destination on the spot', async () => {
    const html = await draw()
    expect(html).toContain('production')
    expect(html).toContain('nobody yet')
    expect(html).toContain('Add a destination')
    expect(html).not.toMatch(/Send test|test message/)
  })

  test('once there is one, a message can prove it arrives', async () => {
    const html = await draw({ rules: [{ ...RULE, state: 'armed' }], places: [OPS] })
    expect(html).toContain('Send test to #ops')
    expect(html).toContain('nothing sent yet')
    expect(html).toContain('A test message goes out the same way')
    expect(html).not.toMatch(/Add a destination|<label/)
  })

  test('an error that set the rule off says whether the alert arrived', async () => {
    const armed = { ...RULE, state: 'armed' } as AlertRule
    const fired = (status: 'delivered' | 'failed') => ({
      ...armed,
      state: 'firing' as const,
      lastFiredAt: new Date(),
      lastFiring: {
        id: 'f',
        title: 'New issue in web',
        status,
        isSending: false,
        createdAt: new Date(),
      },
    })
    const draws = { rules: [fired('delivered')], places: [OPS] }
    expect(await draw(draws)).toContain('>Delivered just now<')
    expect(await draw({ ...draws, rules: [fired('failed')] })).toContain('>Not delivered just now<')
    expect(await draw({ ...draws, rules: [armed] })).not.toMatch(/Never fired|elivered just now/)
  })

  test('a muted rule says so, and offers no test of a way it does not use', async () => {
    const html = await draw({ rules: [{ ...RULE, state: 'muted' }], places: [OPS] })
    expect(html).toContain('>Muted<')
    expect(html).not.toMatch(/Send test|Add a destination/)
  })

  test('rules of two organizations say whose each is, one organization’s need not', async () => {
    const beta = { ...ACME, installationId: 2, login: 'beta', name: 'Beta' } as Organization
    const theirs = { ...RULE, id: 'rule-2', installationId: 2, organization: 'beta' } as AlertRule
    const project = { ...PROJECT, repository: null }
    const both = await draw({ project, orgs: [ACME, beta], rules: [RULE, theirs] })
    expect(both).toMatch(/>acme<[\s\S]*>beta</)
    expect(both).toContain(`Edit ${RULE.name} of beta`)
    expect(await draw({ project })).not.toMatch(/>acme<| of acme/)
  })

  test('what others have set up for their project is not called nobody', async () => {
    const project = { ...PROJECT, repository: 'hooli/web' }
    const html = await draw({ project, rules: [] })
    expect(html).toContain('Alert rules belong to an organization, and hooli is not one of yours')
    expect(html).not.toMatch(/nobody is told|Create a rule/)
    expect(await draw({ project })).toContain('production')
  })

  test('the repository says whose the project is, and one without goes by what is picked', async () => {
    const picked = { rules: [], search: '?org=hooli' }
    expect(await draw(picked)).toContain('Create a rule')
    expect(await draw({ ...picked, project: { ...PROJECT, repository: null } })).toContain(
      'hooli is not one of yours',
    )
    expect(await draw({ search: '?org=hooli' })).toContain('Add a destination')
  })

  test('no rule, no organization and no answer are three different ends', async () => {
    const unwatched = await draw({ rules: [] })
    expect(unwatched).toContain('No alert rule watches web')
    expect(unwatched).not.toContain('A test message')
    expect(await draw({ orgs: [], rules: [] })).toContain('Connect GitHub')
    const failed = await draw({ rules: 'failed' })
    expect(failed).toContain('did not load')
    expect(failed).not.toMatch(/No alert rule|Connect GitHub/)
  })
})
