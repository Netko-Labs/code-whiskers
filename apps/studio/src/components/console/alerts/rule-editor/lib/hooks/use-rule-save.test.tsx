import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { type AnyRouter, useRouter } from '@tanstack/react-router'
import type { AlertRuleInput } from '@/integrations/alerts-api'
import { closeWindow, openWindow } from '@/shared/open-window'
import { renderPage } from '@/shared/render-page'
import { useConsoleStore } from '../../../../use-console-store'
import type { RuleSave } from '../types'
import { useRuleSave } from './use-rule-save'

afterEach(() => {
  mock.restore()
  closeWindow()
  useConsoleStore.getState().clearToast()
})

test('a rule that is created once its page was left is told, and takes nobody back', async () => {
  const held: { router: AnyRouter; save: RuleSave['save'] }[] = []
  const Page = () => {
    held.push({ router: useRouter(), save: useRuleSave(null).save })
    return null
  }
  // Rendered and never mounted, so to the hook its page is not on screen.
  await renderPage(<Page />)
  const [page] = held
  if (!page) throw new Error('the page did not render')
  openWindow()
  const answer = async () => Response.json({ id: 'rule-1', state: 'armed' })
  spyOn(globalThis, 'fetch').mockImplementation(answer as unknown as typeof fetch)
  const navigate = spyOn(page.router, 'navigate')

  page.save({ input: { name: 'Checkout' } as AlertRuleInput, onSaved: () => {} })
  await Bun.sleep(5)
  expect(useConsoleStore.getState().toast?.message).toBe('Checkout armed')
  expect(navigate).not.toHaveBeenCalled()
})
