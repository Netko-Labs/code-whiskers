import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { type AlertRule, alertPreviewQuery, alertRuleQuery } from '@/integrations/alerts-api'
import { ResponseError } from '@/integrations/observability'
import {
  type InstanceReviewer,
  instanceReviewerQuery,
  integrationsQuery,
  type Organization,
  organizationsQuery,
} from '@/integrations/studio-api'
import { type WhiskersProject, whiskersProjectsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { AT, ruleRow } from '../../shared/console-fixtures'
import type { RuleEditorSearch } from './lib'
import { draftFromRule, previewInputOf } from './lib/utils'
import { RuleEditorPage } from './rule-editor-page'

const ORGS = [
  { installationId: 1, login: 'acme', name: 'Acme' },
  { installationId: 2, login: 'umbrella', name: 'Umbrella' },
] as Organization[]
const UNSAVED = 'aria-label="Not saved yet"'
const PROJECT = { id: '7', name: 'hive', repository: 'umbrella/hive', keys: [] } as unknown

const seed = (queryClient: QueryClient, projects: WhiskersProject[] | 'failed') => {
  queryClient.setQueryData(organizationsQuery().queryKey, ORGS)
  queryClient.setQueryData(integrationsQuery().queryKey, [])
  const { queryKey } = whiskersProjectsQuery()
  if (projects === 'failed') failRead(queryClient, queryKey)
  else queryClient.setQueryData(queryKey, projects)
}

const open = (start: RuleEditorSearch, projects: WhiskersProject[] | 'failed', search = '') =>
  renderPage(<RuleEditorPage start={start} />, {
    search,
    seed: (queryClient) => seed(queryClient, projects),
  })

describe('a new rule for one project', () => {
  const start = { template: 'new-issues', project: '7' } as const

  test('watches that project, for whoever owns it', async () => {
    const html = await open(start, [PROJECT as WhiskersProject])
    expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]*>hive</)
    expect(html).toMatch(/<option[^>]*value="2"[^>]*selected[^>]*>umbrella</)
  })

  test('is its owner’s, whatever organization is picked', async () => {
    const html = await open(start, [PROJECT as WhiskersProject], '?org=hooli')
    expect(html).toMatch(/<option[^>]*value="2"[^>]*selected[^>]*>umbrella</)
    expect(html).toContain('Add a destination')
  })

  test('distinguishes another organization’s project from one that is gone', async () => {
    const strays = [{ ...(PROJECT as WhiskersProject), repository: 'hooli/hive' }]
    for (const html of [await open(start, strays), await open({}, [], '?org=hooli')]) {
      expect(html).toContain('hooli is not one of yours here')
      expect(html).not.toContain('<form')
    }
    const html = await open(start, [])
    expect(html).toContain('Choose at least one project, or watch any of them.')
    expect(html).toMatch(/aria-checked="true"[^>]*>Only some</)
  })

  test('is not turned into one for every project when they did not load', async () => {
    const html = await open(start, 'failed')
    expect(html).toContain('The project did not load')
    expect(html).not.toContain(UNSAVED)
  })

  test('among hundreds is there, with a field to find the others by', async () => {
    const others = Array.from({ length: 300 }, (_, index) => ({
      ...(PROJECT as WhiskersProject),
      id: String(1000 + index),
      name: `api-${1000 + index}`,
    }))
    const html = await open(start, [...others, PROJECT as WhiskersProject])
    expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]*>hive</)
    expect(html).toContain('aria-label="Find a project"')
    expect(proseOf(html)).toContain('280 more: type a part of the name.')
    expect(await open(start, [PROJECT as WhiskersProject])).not.toContain('Find a project')
  })

  test('a rule for any project needs no list of them', async () => {
    expect(await open({ template: 'new-issues' }, 'failed')).toContain(UNSAVED)
  })
})

test('what the projects report is read once, for the suggestions and for the note', async () => {
  const clients: QueryClient[] = []
  await renderPage(<RuleEditorPage start={{}} />, {
    seed: (queryClient) => {
      seed(queryClient, [PROJECT as WhiskersProject])
      clients.push(queryClient)
    },
  })
  const reads = clients.flatMap((client) => client.getQueryCache().getAll())
  const names = reads.map(({ queryKey }) => String(queryKey[1]))
  expect(names.filter((name) => name.endsWith('environments'))).toEqual(['project-environments'])
})

describe('a new rule starts where the console is looking', () => {
  const projects = [PROJECT as WhiskersProject]
  const isFor = (installationId: number) =>
    new RegExp(`<option[^>]*value="${installationId}"[^>]*selected`)

  test('for the organization that is picked, on any of its projects', async () => {
    const html = await open({}, projects, '?org=umbrella')
    expect(html).toMatch(isFor(2))
    expect(html).toMatch(/aria-checked="true"[^>]*>Any project</)
    expect(await open({}, projects)).toMatch(isFor(1))
  })

  test('on the projects of the repository that is picked, never on all when they did not load', async () => {
    const html = await open({}, projects, '?scope=umbrella/hive')
    expect(html).toMatch(isFor(2))
    expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]*>hive</)
    expect(await open({}, 'failed', '?scope=umbrella/hive')).toContain('Projects did not load')
    expect(await open({}, 'failed', '?org=umbrella')).toMatch(isFor(2))
  })

  test('though a link that names a project is about that one', async () => {
    const html = await open({ project: '7' }, projects, '?org=acme')
    expect(html).toMatch(isFor(2))
    expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]*>hive</)
  })
})

test('of a project that went to another organization a stored rule still has the name', async () => {
  const openStored = (triggers: AlertRule['triggers']) =>
    renderPage(<RuleEditorPage ruleId="r1" />, {
      seed: (queryClient) => {
        seed(queryClient, [PROJECT as WhiskersProject])
        const rule = ruleRow({ id: 'r1', triggers, projectIds: ['7'] })
        queryClient.setQueryData(alertRuleQuery('r1').queryKey, rule)
      },
    })
  const errors = await openStored(['new_issue'])
  expect(errors).toMatch(/aria-pressed="true"[^>]*><span[^>]*>hive</)
  expect(errors).not.toContain('umbrella/hive')
  // Errors go by the project, reviews by the organization.
  expect(proseOf(await openStored(['needs_human']))).toContain(
    'hive is linked to umbrella/hive now, so a rule of umbrella hears of its reviews, not this one.',
  )
})

describe('a rule that waits for more errors than a project may send', () => {
  const stored = (threshold: number) =>
    ruleRow({ id: 'r1', triggers: ['error_rate'], threshold, windowMinutes: 5 })

  const openAt = (perMinute: number, rule?: AlertRule) =>
    renderPage(<RuleEditorPage ruleId={rule?.id} start={{ template: 'spike' }} />, {
      seed: (queryClient) => {
        queryClient.setQueryData(organizationsQuery().queryKey, ORGS)
        queryClient.setQueryData(integrationsQuery().queryKey, [])
        queryClient.setQueryData(whiskersProjectsQuery().queryKey, [])
        queryClient.setQueryData(instanceReviewerQuery().queryKey, {
          limits: { ingestErrorsPerMinute: { value: perMinute } },
        } as InstanceReviewer)
        if (rule) queryClient.setQueryData(alertRuleQuery(rule.id).queryKey, rule)
      },
    })

  test('says so while it is new, by the limit of this instance', async () => {
    const html = await openAt(1)
    expect(html).toContain('At most 61 errors from one project get through in 1 hour')
    expect(html).toContain('href="/console/settings/general#limits"')
    expect(html).toMatch(/aria-describedby="rule-threshold-note"/)
    expect(await openAt(600)).not.toContain('never fire')
  })

  test('says so when it is stored, and not at what can just be reached', async () => {
    expect(await openAt(600, stored(3_601))).toContain('so this will never fire')
    expect(await openAt(600, stored(3_600))).not.toContain('never fire')
  })
})

test.each([
  [422, 'Text cannot hold a NUL character', 'on what happened: Text cannot hold a NUL character.'],
  [503, 'Whiskers is not answering', 'The server did not answer, so this cannot be tried'],
])('a preview answered with a %i says so', async (status, message, words) => {
  const rule = ruleRow({ id: 'r1', environment: 'prod' })
  const html = await renderPage(<RuleEditorPage ruleId="r1" />, {
    seed: (queryClient) => {
      queryClient.setQueryData(organizationsQuery().queryKey, ORGS)
      queryClient.setQueryData(integrationsQuery().queryKey, [])
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [])
      queryClient.setQueryData(alertRuleQuery('r1').queryKey, rule)
      const { queryKey } = alertPreviewQuery(previewInputOf(draftFromRule(rule)))
      failRead(queryClient, queryKey, new ResponseError(message, status))
    },
  })
  expect(proseOf(html)).toContain(words)
})

test('a saved rule is named where it is edited, not a second time under the trail that says it', async () => {
  const lastFiring = {
    id: 'f',
    title: 'New issue',
    status: 'delivered' as const,
    isSending: false,
    createdAt: AT,
  }
  const html = await renderPage(<RuleEditorPage ruleId="r1" />, {
    seed: (queryClient) => {
      queryClient.setQueryData(organizationsQuery().queryKey, ORGS)
      queryClient.setQueryData(integrationsQuery().queryKey, [])
      queryClient.setQueryData(whiskersProjectsQuery().queryKey, [])
      queryClient.setQueryData(
        alertRuleQuery('r1').queryKey,
        ruleRow({ id: 'r1', name: 'Loud ones', state: 'armed', lastFiring }),
      )
    },
  })
  expect(html.match(/Loud ones/g)).toHaveLength(1)
  expect(html).toContain('value="Loud ones"')
  expect(html).toContain('>delivered ')
})
