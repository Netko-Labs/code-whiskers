import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { type AlertRule, alertRulesQuery } from '@/integrations/alerts-api'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { ruleRow } from '../../../../shared/console-fixtures'
import { useConsoleStore } from '../../../../use-console-store'
import { useWatchAny } from './use-watch-any'

const DEFAULT = {
  name: 'web: new or regressed in production',
  environment: 'production',
  projectIds: ['web'],
}
const RULES = [
  ruleRow({ id: 'acme', ...DEFAULT }),
  ruleRow({ id: 'umbrella', installationId: 2, ...DEFAULT }),
]

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.setState({ toast: null })
})

/** Presses for these rules and answers every write to studio with `answer`. */
async function press(rules: AlertRule[], answer: () => Response) {
  const seen: { queryClient?: QueryClient; watchAny?: ReturnType<typeof useWatchAny> } = {}
  const Page = () => {
    seen.watchAny = useWatchAny()
    return null
  }
  await renderPage(<Page />, {
    seed: (queryClient) => {
      seen.queryClient = queryClient
      queryClient.setQueryData(alertRulesQuery().queryKey, RULES)
    },
  })
  openWindow()
  const sent: string[] = []
  spyOn(globalThis, 'fetch').mockImplementation((async (url: URL | string, init: RequestInit) => {
    sent.push(`${String(url).split('/').at(-1)} ${init.body}`)
    return answer()
  }) as unknown as typeof fetch)
  seen.watchAny?.('web', rules)
  const watched = () =>
    seen.queryClient
      ?.getQueryData(alertRulesQuery().queryKey)
      ?.map(({ environment, name }) => ({ environment, name }))
  return { sent, watched }
}

const toast = () => useConsoleStore.getState().toast
const BEFORE = { environment: 'production', name: DEFAULT.name }
const AFTER = { environment: null, name: 'web: new or regressed' }

test('one press has every rule watch any environment, and Undo gives each back what it was', async () => {
  const { sent, watched } = await press(RULES, () => Response.json({ ok: true }))
  expect(watched()).toEqual([AFTER, AFTER])
  expect(toast()?.message).toBe('web is watched in any environment')
  await Bun.sleep(5)
  expect(sent).toEqual([
    'acme {"environment":null,"name":"web: new or regressed"}',
    'umbrella {"environment":null,"name":"web: new or regressed"}',
  ])

  toast()?.onUndo?.()
  expect(watched()).toEqual([BEFORE, BEFORE])
  await Bun.sleep(5)
  expect(sent.slice(2)).toEqual([
    'acme {"environment":"production","name":"web: new or regressed in production"}',
    'umbrella {"environment":"production","name":"web: new or regressed in production"}',
  ])
})

test('a rule studio did not change is shown as it was, and says so', async () => {
  const [rule] = RULES
  if (!rule) throw new Error('there is no rule')
  const { watched } = await press([rule], () => Response.json({ error: 'No.' }, { status: 503 }))
  expect(watched()).toEqual([AFTER, BEFORE])
  await Bun.sleep(5)
  expect(watched()).toEqual([BEFORE, BEFORE])
  expect(toast()?.message).toContain('web: new or regressed in production was not changed')
})
