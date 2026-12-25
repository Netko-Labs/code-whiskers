import { describe, expect, test } from 'bun:test'
import { type WhiskersProject, whiskersProjectsQuery } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { ScopeGate } from './scope-gate'

const PROJECTS = [
  { id: '7', name: 'checkout-api', repository: 'acme/checkout' },
] as unknown as WhiskersProject[]
const PAGE = (
  <ScopeGate reason="Lines arrive with a key." skeleton={<p>loading</p>}>
    <p>the page</p>
  </ScopeGate>
)

const render = (search: string) =>
  renderPage(PAGE, {
    search,
    seed: (queryClient) => queryClient.setQueryData(whiskersProjectsQuery().queryKey, PROJECTS),
  })

describe('ScopeGate', () => {
  test('a repository without a project is told so, instead of an empty page', async () => {
    const html = await render('?scope=acme/pricing')
    expect(html).toContain('No project for acme/pricing')
    expect(html).toContain('Lines arrive with a key.')
    expect(html).toContain('Show all repositories')
    expect(html).not.toContain('the page')
  })

  test('an organization without a project is told so, and the way out is the organization', async () => {
    const html = await render('?org=empty-org')
    expect(html).toContain('No project for empty-org')
    expect(html).toContain('one of its repositories')
    expect(html).toContain('Show all organizations')
    expect(html).not.toContain('Show all repositories')
    expect(await render('?org=Acme')).toContain('the page')
  })

  test('a project that was deleted is not found, instead of never set up', async () => {
    const html = await render('?scope=project:99')
    expect(html).toContain('Project 99 not found')
    expect(html).toContain('Show all repositories')
    expect(html).not.toContain('the page')
  })

  test('a linked repository, one project and everything all show the page', async () => {
    for (const search of ['?scope=acme/checkout', '?scope=project:7', '']) {
      expect(await render(search)).toContain('the page')
    }
  })

  test('while the projects are not known, a repository is not said to have none', async () => {
    const search = '?scope=acme/pricing'
    expect(await renderPage(PAGE, { search })).toContain('loading')
    const html = await renderPage(PAGE, {
      search,
      seed: (queryClient) => failRead(queryClient, whiskersProjectsQuery().queryKey),
    })
    expect(html).toContain('Try again')
    expect(html).not.toContain('No project')
  })
})
