import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { type AlertRule, alertRuleQuery, alertRulesQuery } from '@/integrations/alerts-api'
import { integrationsQuery, organizationsQuery } from '@/integrations/studio-api'
import {
  type WhiskersProjectEnvironments,
  whiskersProjectEnvironmentsQuery,
  whiskersProjectsQuery,
} from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { AT, ruleRow } from '../shared/console-fixtures'
import { ProjectAlerts } from './project-alerts'
import { RuleEditorPage } from './rule-editor'
import { RulesPage } from './rules-page'

const PROJECT = { id: '7', name: 'web', repository: 'acme/web', lastEventAt: AT }
const RULE = ruleRow({ environment: 'production', projectIds: ['7'], state: 'armed' })
const PROD: WhiskersProjectEnvironments[] = [
  { projectId: '7', environments: ['prod'], appEnvironments: ['prod'], hasUnnamed: false },
]
const NOTE = 'No stored event came from production, only from prod.'

type Seed = (queryClient: QueryClient) => void
type Place = [name: string, draw: (rule: AlertRule, reports: Seed) => Promise<string>]

const answering =
  (reports: WhiskersProjectEnvironments[] | null): Seed =>
  (queryClient) =>
    queryClient.setQueryData(whiskersProjectEnvironmentsQuery().queryKey, reports)

const seeded =
  (rule: AlertRule, reports: Seed): Seed =>
  (queryClient) => {
    queryClient.setQueryData(organizationsQuery().queryKey, [
      { installationId: 1, login: 'acme', name: 'Acme' },
    ] as never)
    queryClient.setQueryData(integrationsQuery().queryKey, [])
    queryClient.setQueryData(whiskersProjectsQuery().queryKey, [PROJECT] as never)
    queryClient.setQueryData(alertRulesQuery().queryKey, [rule])
    queryClient.setQueryData(alertRuleQuery(rule.id).queryKey, rule)
    reports(queryClient)
  }

const LISTS: Place[] = [
  [
    'the list of rules',
    (rule, reports) => renderPage(<RulesPage />, { seed: seeded(rule, reports) }),
  ],
  [
    'the alerts of a project',
    (rule, reports) =>
      renderPage(<ProjectAlerts project={PROJECT} isTelemetry={false} />, {
        seed: seeded(rule, reports),
      }),
  ],
]
const EDITOR: Place = [
  'the editor',
  (rule, reports) =>
    renderPage(<RuleEditorPage ruleId={rule.id} />, { seed: seeded(rule, reports) }),
]

describe.each([...LISTS, EDITOR])('%s', (_name, draw) => {
  test('says that nothing came from where a rule waits, and what does', async () => {
    expect(await draw(RULE, answering(PROD))).toContain(NOTE)
  })

  test('says nothing before that is known', async () => {
    const asked = await draw(RULE, () => {})
    const fromAnOlderWorker = await draw(RULE, answering(null))
    const silent = await draw(RULE, (queryClient) => {
      answering(PROD)(queryClient)
      failRead(queryClient, whiskersProjectEnvironmentsQuery().queryKey)
    })
    for (const html of [asked, fromAnOlderWorker, silent]) {
      expect(html).toContain('production')
      expect(html).not.toContain('No stored event')
    }
  })
})

test.each(LISTS)('%s leaves a muted rule alone', async (_name, draw) => {
  const html = await draw({ ...RULE, state: 'muted' }, answering(PROD))
  expect(html).toContain('production')
  expect(html).not.toContain('No stored event')
})

describe('the editor', () => {
  const [, draw] = EDITOR

  test('says it of the field it is about', async () => {
    const html = await draw(RULE, answering(PROD))
    expect(html).toMatch(/<input[^>]*aria-describedby="rule-environment-note"[^>]*>/)
    expect(html).toMatch(/id="rule-environment-note"[^>]*>(<[^>]*>)*No stored event/)
  })

  test('waits for a new rule to say which projects it means', async () => {
    const open = (project?: string) =>
      renderPage(<RuleEditorPage start={{ template: 'new-issues', project }} />, {
        seed: seeded(RULE, answering(PROD)),
      })
    expect(await open()).toContain(NOTE)
    expect(await open('7')).toContain(NOTE)
    expect(await open('gone')).not.toContain('No stored event')
  })
})
