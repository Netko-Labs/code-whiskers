import { expect, test } from 'bun:test'
import {
  installationsQuery,
  instanceHealthQuery,
  instanceReviewerQuery,
} from '@/integrations/studio-api'
import { renderPage } from '@/shared/render-page'
import { SettingsGeneral } from './settings-general'

const NO_KEY = 'add OPENROUTER_API_KEY in the AI reviewer settings'

const pageWith = (isReviewerKnown: boolean, problems = [NO_KEY]) =>
  renderPage(<SettingsGeneral />, {
    seed: (queryClient) => {
      queryClient.setQueryData(installationsQuery().queryKey, [])
      queryClient.setQueryData(instanceHealthQuery().queryKey, {
        status: 'ok',
        latencyMs: 4,
        checkedAt: new Date(),
        release: null,
      })
      if (!isReviewerKnown) return
      queryClient.setQueryData(instanceReviewerQuery().queryKey, {
        provider: 'openrouter',
        model: 'm',
        isAgentic: false,
        credentials: [],
        executable: null,
        problems,
      })
    },
  })

test('no setting is shown before it is known what goes above it: it would move away', async () => {
  const waiting = await pageWith(false)
  expect(waiting).not.toContain('AI reviewer')
  expect(waiting).toContain('data-slot="skeleton"')

  const known = await pageWith(true)
  expect(known).toContain('Needs attention')
  expect(known.indexOf('Needs attention')).toBeLessThan(known.indexOf('AI reviewer'))
})

test('two keys to add are told apart without seeing their rows', async () => {
  const html = await pageWith(true, [NO_KEY, NO_KEY.replace('OPENROUTER', 'ANTHROPIC')])
  const about = [...html.matchAll(/aria-describedby="([^"]+)"[^>]*>Add the key/g)].map(
    ([, id]) => html.split(`id="${id}"`)[1]?.match(/>([^<]+)</)?.[1],
  )
  expect(about).toEqual(['No key for OpenRouter', 'No key for Anthropic'])
})
