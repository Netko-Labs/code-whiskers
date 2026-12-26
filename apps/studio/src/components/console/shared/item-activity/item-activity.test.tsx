import { expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { organizationsQuery, triageActivityQuery } from '@/integrations/studio-api'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import { ItemActivity } from './item-activity'

const activityOf = async (scope: string) => {
  const subject = { scope, itemKind: 'review', itemRef: '#13' } as const
  const html = await renderPage(<ItemActivity subject={subject} noun="review" />, {
    seed: (queryClient) => {
      queryClient.setQueryData(organizationsQuery().queryKey, [{ login: 'acme' } as never])
      failRead(queryClient, triageActivityQuery(subject).queryKey)
    },
  })
  return { html, words: proseOf(html) }
}

test('who may not read what others decided is told so, and not asked for a comment', async () => {
  const { html, words } = await activityOf('hooli/web')
  expect(words).toContain(
    'Decisions and comments belong to an organization, and hooli is not one of yours here.',
  )
  expect(words).not.toMatch(/did not load|Try again/)
  expect(html).not.toContain('<textarea')
})

test('one of the viewer’s own, or of a project, that did not load may be asked for again', async () => {
  for (const scope of ['Acme/web', 'project:4']) {
    const { html, words } = await activityOf(scope)
    expect(words).toContain('The activity did not load.')
    expect(html).toContain('<textarea')
  }
})

test('studio’s answer about a thread stands without the organizations, its no only with them', async () => {
  const subject = { scope: 'acme/web', itemKind: 'review', itemRef: '#13' } as const
  const { queryKey } = triageActivityQuery(subject)
  const wordsWhere = async (seed: (client: QueryClient) => void) =>
    proseOf(await renderPage(<ItemActivity subject={subject} noun="review" />, { seed }))

  const read = await wordsWhere((client) => {
    client.setQueryData(queryKey, [])
    failRead(client, organizationsQuery().queryKey)
  })
  expect(read).toContain('No comments yet.')
  expect(read).not.toContain('did not load')
  expect(await wordsWhere((client) => failRead(client, queryKey))).not.toContain('did not load')
})
