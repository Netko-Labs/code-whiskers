import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { alertRulesQuery } from '@/integrations/alerts-api'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { ruleRow } from '../../../../shared/console-fixtures'
import { useConsoleStore } from '../../../../use-console-store'
import { useRuleMute } from './use-rule-mute'

const RULE = ruleRow({ state: 'armed' })

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.setState({ toast: null })
})

test('a rule armed again from the toast stays armed, also when the mute is slow', async () => {
  const seen: { queryClient?: QueryClient; mute?: ReturnType<typeof useRuleMute> } = {}
  const Page = () => {
    seen.mute = useRuleMute()
    return null
  }
  await renderPage(<Page />, {
    seed: (queryClient) => {
      seen.queryClient = queryClient
      queryClient.setQueryData(alertRulesQuery().queryKey, [RULE])
    },
  })
  openWindow()
  const slow = Promise.withResolvers<Response>()
  const answers = [slow.promise, Response.json({ ok: true })]
  const sent: unknown[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)))
    return answers.shift()
  }) as unknown as typeof fetch)

  seen.mute?.(RULE, true)
  useConsoleStore.getState().toast?.onUndo?.()
  await Bun.sleep(5)
  expect(sent).toEqual([{ isMuted: true }])
  slow.resolve(Response.json({ ok: true }))
  await Bun.sleep(5)
  expect(sent).toEqual([{ isMuted: true }, { isMuted: false }])
  expect(seen.queryClient?.getQueryData(alertRulesQuery().queryKey)?.[0]?.state).toBe('armed')
})
