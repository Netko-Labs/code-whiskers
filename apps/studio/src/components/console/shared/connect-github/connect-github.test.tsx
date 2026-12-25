import { describe, expect, test } from 'bun:test'
import { instanceQuery, instanceReviewerQuery } from '@/integrations/studio-api'
import { renderPage, wordsOf } from '@/shared/render-page'
import { ConnectGithub } from './connect-github'

const INSTALL_URL = 'https://github.com/apps/example/installations/new'

const render = (app?: string | null) =>
  renderPage(<ConnectGithub subject="Notes" />, {
    seed: (queryClient) => {
      queryClient.setQueryData(instanceQuery().queryKey, {
        githubApp: { installUrl: INSTALL_URL },
      } as never)
      if (app === undefined) return
      const reviewer = { problems: [], github: { app, webhooks: null } }
      queryClient.setQueryData(instanceReviewerQuery().queryKey, reviewer as never)
    },
  })

describe('the way to a first organization', () => {
  test('installs the App of this instance, or reads GitHub again if that was done', async () => {
    const html = await render(null)
    expect(wordsOf(html)).toContain('Notes belong to an organization. Install the GitHub App')
    expect(html).toContain(`href="${INSTALL_URL}"`)
    expect(wordsOf(html)).toContain('Installed already? Sync it')
  })

  test('an instance without an App says what to set, and offers none to install', async () => {
    const html = await render('set GITHUB_APP_ID on the worker')
    expect(wordsOf(html)).toMatch(
      /belong to an organization\. Set\s+GITHUB_APP_ID\s+on the worker\./,
    )
    expect(html).toMatch(/<a href="https:[^>]*>Open the guide/)
    expect(html).not.toContain(INSTALL_URL)
  })

  test('until the worker said which it is, the settings do', async () => {
    const html = await render()
    expect(html).toContain('href="/console/settings/github"')
    expect(html).not.toContain(INSTALL_URL)
  })
})
