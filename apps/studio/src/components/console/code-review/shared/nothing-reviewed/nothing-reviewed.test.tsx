import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import {
  type InstanceReviewer,
  instanceReviewerQuery,
  organizationsQuery,
  repositoriesQuery,
} from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { repository } from '../review-fixtures'
import { NothingReviewed } from './nothing-reviewed'

const render = (seed?: (queryClient: QueryClient) => void) =>
  renderPage(
    <NothingReviewed
      title="Nothing yet"
      subject="Findings"
      setup="Turn reviews on."
      waiting="Open one."
    />,
    { seed },
  )
const read = async (seed?: (queryClient: QueryClient) => void) => proseOf(await render(seed))
const RUNS = { problems: [] as string[], github: { app: null, webhooks: null } }
const seedWith =
  (repositories: ReturnType<typeof repository>[], reviewer: Partial<InstanceReviewer> = RUNS) =>
  (queryClient: QueryClient) => {
    queryClient.setQueryData(repositoriesQuery().queryKey, repositories)
    queryClient.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
    queryClient.setQueryData(instanceReviewerQuery().queryKey, reviewer as InstanceReviewer)
  }
const known = (...repositories: ReturnType<typeof repository>[]) => read(seedWith(repositories))

describe('before the first review', () => {
  test('nobody is asked to turn on what is on', async () => {
    const words = await known(repository(), repository({ isWatched: false }))
    expect(words).toContain('Reviews are on for 1 repository. Open one.')
    expect(words).not.toContain('Turn reviews on')
  })

  test('what keeps every review from running comes before the wait for a pull request', async () => {
    const lacking = (reviewer: Partial<InstanceReviewer>) =>
      render(seedWith([repository()], { ...RUNS, ...reviewer }))
    const app = 'set GITHUB_APP_ID on the worker'
    const key = 'add OPENAI_API_KEY in the AI reviewer settings'
    const noApp = await lacking({ github: { app, webhooks: null }, problems: [key] })
    expect(proseOf(noApp)).toContain(
      'Reviews are on for 1 repository, but none can run yet. Set GITHUB_APP_ID on the worker.',
    )
    expect(noApp).toMatch(/<a href="https:[^>]*>Open the guide/)
    expect(proseOf(noApp)).not.toContain('Open one.')

    const noKey = await lacking({ problems: [key] })
    expect(proseOf(noKey)).toContain('Add OPENAI_API_KEY in the AI reviewer settings.')
    expect(noKey).toContain('href="/console/settings/general#ai-reviewer"')
  })

  test('a key only mentions need keeps no review from running, and silence is no reason', async () => {
    const mentions = 'add OPENROUTER_API_KEY in the AI reviewer settings — mentions fail without it'
    const silent = read((queryClient) => {
      seedWith([repository()])(queryClient)
      queryClient.removeQueries({ queryKey: instanceReviewerQuery().queryKey, exact: true })
      failRead(queryClient, instanceReviewerQuery().queryKey)
    })
    const words = [
      await read(seedWith([repository()], { ...RUNS, problems: [mentions] })),
      await silent,
    ]
    for (const said of words) expect(said).toContain('Reviews are on for 1 repository. Open one.')
  })

  test('without a repository to review the setup comes first, also when none could be read', async () => {
    const failed = read((queryClient) => {
      failRead(queryClient, repositoriesQuery().queryKey)
      failRead(queryClient, organizationsQuery().queryKey)
    })
    for (const words of [
      await known(),
      await known(repository({ isWatched: false })),
      await failed,
    ]) {
      expect(words).toContain('Turn reviews on.')
      expect(words).toContain('Choose repositories')
    }
  })

  test('without an organization there is no repository to choose: GitHub comes first', async () => {
    const words = await read((queryClient) => {
      queryClient.setQueryData(repositoriesQuery().queryKey, [])
      queryClient.setQueryData(organizationsQuery().queryKey, [])
    })
    expect(words).toContain('Connect GitHub first')
    expect(words).toContain('Findings belong to an organization.')
    expect(words).not.toContain('Choose repositories')
  })

  test('while nobody knows which it is, nothing is said', async () => {
    expect(await read()).toBe('')
    expect(
      await read((queryClient) => queryClient.setQueryData(repositoriesQuery().queryKey, [])),
    ).toBe('')
  })
})
