import { describe, expect, test } from 'bun:test'
import { type WhiskersProject, whiskersProjectsQuery } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { ProjectList } from './project-list'

const PROJECTS = [
  {
    id: '7',
    name: 'checkout-api',
    repository: 'acme/checkout',
    keys: [],
    createdAt: new Date('2026-10-01'),
    issues: 0,
    lastEventAt: null,
  },
] as WhiskersProject[]

const render = (scope: string, projects = PROJECTS) =>
  renderPage(<ProjectList />, {
    search: `?scope=${scope}`,
    seed: (queryClient) => queryClient.setQueryData(whiskersProjectsQuery().queryKey, projects),
  })

describe('projects in a scope', () => {
  test('a repository without one is named, a deleted project is called gone', async () => {
    expect(await render('acme/checkout')).toContain('checkout-api')
    expect(await render('acme/pricing')).toContain('No project for acme/pricing')
    expect(await render('project:9')).toContain('Project 9 not found')
  })

  test('before the first project the scope does not matter', async () => {
    expect(await render('acme/pricing', [])).toContain('No projects yet')
  })
})
