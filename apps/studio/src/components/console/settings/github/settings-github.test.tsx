import { describe, expect, test } from 'bun:test'
import {
  type InstanceHealth,
  type InstanceReviewer,
  installationsQuery,
  instanceHealthQuery,
  instanceReviewerQuery,
} from '@/integrations/studio-api'
import { renderPage } from '@/shared/render-page'
import { SettingsGithub } from './settings-github'

const NOWHERE = 'The App is not installed anywhere'

const pageWith = (github: InstanceReviewer['github'], status: InstanceHealth['status'] = 'ok') =>
  renderPage(<SettingsGithub />, {
    seed: (queryClient) => {
      queryClient.setQueryData(installationsQuery().queryKey, [])
      queryClient.setQueryData(instanceHealthQuery().queryKey, {
        status,
        latencyMs: 4,
        checkedAt: new Date(),
        release: null,
      })
      queryClient.setQueryData(instanceReviewerQuery().queryKey, {
        provider: 'openrouter',
        model: 'm',
        isAgentic: false,
        credentials: [],
        executable: null,
        problems: ['add OPENROUTER_API_KEY in the AI reviewer settings'],
        github,
      })
    },
  })

describe('Settings → GitHub without an account', () => {
  test('says the App is installed nowhere once Whiskers can ask GitHub', async () => {
    const html = await pageWith({ app: null, webhooks: null })
    expect(html).toContain(NOWHERE)
    expect(html).not.toContain('Needs attention')
  })

  test('names the variable that is missing instead of claiming what nobody could look up', async () => {
    const html = await pageWith({ app: 'set GITHUB_APP_ID on the worker', webhooks: null })
    expect(html).toContain('Whiskers cannot act on GitHub')
    expect(html).toContain('GITHUB_APP_ID</code>')
    expect(html).not.toContain(NOWHERE)
    expect(html).not.toContain('OPENROUTER_API_KEY')
  })

  test('leads to where the values come from, once for all of them', async () => {
    const html = await pageWith({
      app: 'set GITHUB_APP_ID on the worker',
      webhooks: 'set GITHUB_WEBHOOK_SECRET on the worker',
    })
    expect(html.match(/docs\/github-app\.md/g)).toHaveLength(1)
    expect(html).not.toContain('Check again')
  })

  test('a webhook secret that is missing keeps nobody from installing the App', async () => {
    const html = await pageWith({
      app: null,
      webhooks: 'set GITHUB_WEBHOOK_SECRET on the worker',
    })
    expect(html).toContain('Needs attention')
    expect(html).toContain(NOWHERE)
  })

  test('a worker that is away cannot have looked either, and nothing here is read until it is back', async () => {
    const html = await pageWith({ app: null, webhooks: null }, 'unreachable')
    expect(html).toContain('Whiskers is not answering')
    expect(html).not.toContain(NOWHERE)
  })
})
