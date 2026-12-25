import { expect, test } from 'bun:test'
import { INHERITED_REVIEWER_SETTINGS, REVIEWER_CREDENTIALS } from '@code-whiskers/studio-domain'
import { instanceReviewerQuery, reviewerSettingsQuery } from '@/integrations/studio-api'
import { proseOf, renderPage } from '@/shared/render-page'
import { AiReviewer } from '.'

const REPORT = {
  provider: 'openrouter',
  model: 'm',
  isAgentic: false,
  credentials: [],
  executable: null,
  problems: [],
}

test.each([
  ['the name its worker answers to', { ...REPORT, botHandle: 'acme-cat' }, 'acme-cat'],
  ['the usual one while an older worker does not say', REPORT, 'code-whiskers'],
])('Mentions and fixes tell people to call the bot by %s', async (_, reviewer, handle) => {
  const html = await renderPage(<AiReviewer />, {
    seed: (queryClient) => {
      queryClient.setQueryData(instanceReviewerQuery().queryKey, reviewer)
      queryClient.setQueryData(reviewerSettingsQuery().queryKey, {
        settings: INHERITED_REVIEWER_SETTINGS,
        credentials: [],
        updatedAt: null,
      })
    },
  })
  expect(proseOf(html)).toContain(`a question to @${handle}, and @${handle} fix, which replies`)
})

test('a key that can no longer be read is asked for again, though no provider needs it now', async () => {
  const html = await renderPage(<AiReviewer />, {
    seed: (queryClient) => {
      queryClient.setQueryData(instanceReviewerQuery().queryKey, REPORT)
      queryClient.setQueryData(reviewerSettingsQuery().queryKey, {
        settings: INHERITED_REVIEWER_SETTINGS,
        credentials: REVIEWER_CREDENTIALS.map((name) => ({
          name,
          isSet: name === 'OPENAI_API_KEY',
          isReadable: false,
          updatedAt: null,
        })),
        updatedAt: null,
      })
    },
  })
  const folded = html.indexOf('Other providers')
  expect(html.indexOf('Stored under another ENCRYPTION_KEY: paste it again')).toBeGreaterThan(-1)
  expect(html.indexOf('Stored under another ENCRYPTION_KEY')).toBeLessThan(folded)
})
