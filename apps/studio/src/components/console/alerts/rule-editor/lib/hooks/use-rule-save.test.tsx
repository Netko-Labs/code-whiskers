import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { type AnyRouter, useRouter } from '@tanstack/react-router'
import type { AlertRule, AlertRuleInput } from '@/integrations/alerts-api'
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

const toast = () => useConsoleStore.getState().toast?.message

/** The page is rendered and never mounted, so to the hook it was left before studio answered. */
async function createdOnceThePageWasLeft(state: AlertRule['state']) {
  const held: { router: AnyRouter; save: RuleSave['save'] }[] = []
  const Page = () => {
    held.push({ router: useRouter(), save: useRuleSave(null).save })
    return null
  }
  await renderPage(<Page />)
  const [page] = held
  if (!page) throw new Error('the page did not render')
  openWindow()
  const answer = async () => Response.json({ id: 'rule-1', state })
  spyOn(globalThis, 'fetch').mockImplementation(answer as unknown as typeof fetch)
  const navigate = spyOn(page.router, 'navigate')

  page.save({ input: { name: 'Checkout' } as AlertRuleInput, onSaved: () => {} })
  await Bun.sleep(5)
  return navigate
}

test('a rule that is created once its page was left is told, and takes nobody back', async () => {
  const navigate = await createdOnceThePageWasLeft('armed')
  expect(toast()).toBe('Checkout armed')
  expect(navigate).not.toHaveBeenCalled()
})

test('a rule with nobody to tell says so, and does not call itself armed', async () => {
  await createdOnceThePageWasLeft('waiting')
  expect(toast()).toBe(
    'Saved. It has nobody to tell yet, and arms itself with the first destination.',
  )
})
