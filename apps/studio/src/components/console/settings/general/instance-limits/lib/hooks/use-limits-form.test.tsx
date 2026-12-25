import { afterAll, expect, mock, spyOn, test } from 'bun:test'
import { withWindow } from '@/shared/open-window'
import { walkHook } from '@/shared/walk-hook'
import type { LimitsForm } from '../types'
import { useLimitsForm } from './use-limits-form'

withWindow()
afterAll(() => {
  mock.restore()
})

const edit = (form: LimitsForm) => form.setValue('maxConcurrentReviews', '5')
const enter = (form: LimitsForm) => form.save()

test('Enter sends a change once, alone, and nothing where nothing changed', async () => {
  const unanswered = (() => new Promise<Response>(() => {})) as unknown as typeof fetch
  const sent = spyOn(globalThis, 'fetch').mockImplementation(unanswered)
  walkHook(useLimitsForm, enter)
  await Bun.sleep(0)
  expect(sent).not.toHaveBeenCalled()
  walkHook(useLimitsForm, edit, enter, enter, enter)
  await Bun.sleep(0)
  expect(sent).toHaveBeenCalledTimes(1)
  // The other fields may be somebody else's by now.
  expect(JSON.parse(String(sent.mock.calls[0]?.[1]?.body))).toEqual({ maxConcurrentReviews: 5 })
})
