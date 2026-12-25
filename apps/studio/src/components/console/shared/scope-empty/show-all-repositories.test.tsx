import { describe, expect, test } from 'bun:test'
import { renderPage } from '@/shared/render-page'
import { useOrganizationScope } from '../console-scope'
import { ShowAllRepositories } from './show-all-repositories'

/** A page about what is a whole organization's, as Integrations is. */
const OfOrganization = () => <ShowAllRepositories scope={useOrganizationScope()} />

describe('ShowAllRepositories', () => {
  test.each([
    ['?org=acme&q=late', 'Show all organizations', '/?q=late'],
    ['?scope=acme/jobs&q=late', 'Show all repositories', '/?q=late'],
    ['?org=acme&scope=acme/jobs', 'Show all repositories', '/?org=acme'],
  ])('from %s it is one step, and the rest of the address stays', async (search, words, to) => {
    const html = await renderPage(<ShowAllRepositories />, { search })
    expect(html).toContain(words)
    expect(html).toContain(`href="${to}"`)
  })

  test('a page of a whole organization leaves that, beside a repository it never looked at', async () => {
    const html = await renderPage(<OfOrganization />, { search: '?org=acme&scope=acme/jobs' })
    expect(html).toContain('Show all organizations')
    expect(html).toContain('href="/?scope=acme%2Fjobs"')
  })

  test('it is a way out, never the page it stands on', async () => {
    const html = await renderPage(<ShowAllRepositories />, { search: '?org=acme' })
    expect(html).not.toContain('aria-current')
  })
})
