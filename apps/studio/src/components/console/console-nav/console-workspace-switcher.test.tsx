import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { instanceQuery, organizationsQuery } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { renderPage } from '@/shared/render-page'
import { ConsoleWorkspaceSwitcher } from './console-workspace-switcher'

const ORGS = organizationsQuery().queryKey
const switcher = (seed?: (queryClient: QueryClient) => void) =>
  renderPage(<ConsoleWorkspaceSwitcher />, { seed })

describe('ConsoleWorkspaceSwitcher', () => {
  test('asks for GitHub only once it is known that nobody installed the App', async () => {
    expect(await switcher()).not.toContain('Connect GitHub')
    const failed = await switcher((queryClient) => failRead(queryClient, ORGS))
    expect(failed).toContain('Reload organizations')
    expect(failed).not.toContain('Connect GitHub')
    expect(await switcher((queryClient) => queryClient.setQueryData(ORGS, []))).toContain(
      'Connect GitHub',
    )
  })

  test('an account is called what its repositories and addresses call it', async () => {
    const html = await switcher((queryClient) =>
      queryClient.setQueryData(ORGS, [
        { login: 'acme-labs', name: 'Acme Laboratories', accountType: 'Organization' },
      ] as never),
    )
    expect(html).toContain('acme-labs')
    expect(html).not.toContain('Acme Laboratories')
  })

  test('the way to GitHub leads somewhere, also before the App has an address', async () => {
    const connect = (installUrl: string) =>
      switcher((queryClient) => {
        queryClient.setQueryData(ORGS, [])
        queryClient.setQueryData(instanceQuery().queryKey, {
          githubApp: { slug: '', url: '', installUrl },
        } as never)
      })
    expect(await connect('https://github.com/apps/whiskers/installations/new')).toContain(
      'href="https://github.com/apps/whiskers/installations/new"',
    )
    expect(await connect('')).toContain('href="/console/settings/github"')
  })
})
