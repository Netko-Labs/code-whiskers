import { expect, test } from 'bun:test'
import { WHISKERS_QUERY_KEY, whiskersLogPatternListSchema } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { LogsExplorer } from '../logs-explorer'

test('a placeholder says what it stands for, and a word of the line is only that word', async () => {
  const patterns = whiskersLogPatternListSchema.parse([
    {
      hash: 'p-1',
      projectId: '7',
      service: 'cart',
      pattern: '<n>__proto__',
      count: 2,
      hourly: [0, 2],
      firstSeen: '2026-12-23T11:00:00Z',
      lastSeen: '2026-12-23T12:00:00Z',
      samples: [],
    },
  ])
  const html = await renderPage(<LogsExplorer search={{ view: 'patterns' }} />, {
    seed: (queryClient) =>
      queryClient.setQueryDefaults([WHISKERS_QUERY_KEY, 'log-patterns', 'explorer'], {
        initialData: patterns,
      }),
  })
  expect(html).toContain('<span title="a number" class="text-muted-foreground">&lt;n&gt;</span>')
  expect(html).toContain('<span class="">__proto__</span>')
})
