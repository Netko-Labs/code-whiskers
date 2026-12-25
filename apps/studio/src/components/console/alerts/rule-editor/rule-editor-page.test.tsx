import { describe, expect, test } from 'bun:test'
import { integrationsQuery, type Organization, organizationsQuery } from '@/integrations/studio-api'
import { type WhiskersProject, whiskersProjectsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import type { RuleEditorSearch } from './lib'
import { RuleEditorPage } from './rule-editor-page'

const ORGS = [
  { installationId: 1, login: 'acme', name: 'Acme' },
  { installationId: 2, login: 'umbrella', name: 'Umbrella' },
] as Organization[]
const UNSAVED = 'aria-label="Not saved yet"'
const PROJECT = { id: '7', name: 'hive', repository: 'umbrella/hive', keys: [] } as unknown

const open = (start: RuleEditorSearch, projects: WhiskersProject[] | 'failed') =>
  renderPage(<RuleEditorPage start={start} />, {
    seed: (queryClient) => {
      queryClient.setQueryData(organizationsQuery().queryKey, ORGS)
      queryClient.setQueryData(integrationsQuery().queryKey, [])
      const { queryKey } = whiskersProjectsQuery()
      if (projects === 'failed') failRead(queryClient, queryKey)
      else queryClient.setQueryData(queryKey, projects)
    },
  })

describe('a new rule for one project', () => {
  const start = { template: 'new-issues', project: '7' } as const

  test('watches that project, for whoever owns it', async () => {
    const html = await open(start, [PROJECT as WhiskersProject])
    expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]*>hive</)
    expect(html).toMatch(/<option[^>]*value="2"[^>]*selected[^>]*>umbrella</)
  })

  test('that no connected organization has is left to choose, and not saved for all', async () => {
    const strays = [{ ...(PROJECT as WhiskersProject), repository: 'hooli/hive' }]
    for (const projects of [strays, []]) {
      const html = await open(start, projects)
      expect(html).toContain('Choose at least one project, or watch any of them.')
      expect(html).toMatch(/aria-checked="true"[^>]*>Only some</)
    }
  })

  test('is not turned into one for every project when they did not load', async () => {
    const html = await open(start, 'failed')
    expect(html).toContain('The project did not load')
    expect(html).not.toContain(UNSAVED)
  })

  test('a rule for any project needs no list of them', async () => {
    expect(await open({ template: 'new-issues' }, 'failed')).toContain(UNSAVED)
  })
})
