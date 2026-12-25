import { afterAll, expect, mock, spyOn, test } from 'bun:test'
import type { WhiskersProject } from '@/integrations/whiskers'
import { withWindow } from '@/shared/open-window'
import { walkHook } from '@/shared/walk-hook'
import type { GeneralForm } from '../types'
import { useProjectGeneral } from './use-project-general'

const PROJECT = { id: '7', name: 'checkout', repository: 'acme/checkout' } as WhiskersProject

withWindow()
afterAll(() => {
  mock.restore()
})

const useGeneral = () => useProjectGeneral(PROJECT)
const rename = (form: GeneralForm) => form.change({ name: 'checkout-api' })
const enter = (form: GeneralForm) => form.save()

test('Enter pressed again while a change is being saved sends nothing', async () => {
  const unanswered = (() => new Promise<Response>(() => {})) as unknown as typeof fetch
  const sent = spyOn(globalThis, 'fetch').mockImplementation(unanswered)
  walkHook(useGeneral, enter)
  await Bun.sleep(0)
  expect(sent).not.toHaveBeenCalled()
  walkHook(useGeneral, rename, enter, enter, enter)
  await Bun.sleep(0)
  expect(sent).toHaveBeenCalledTimes(1)
})
