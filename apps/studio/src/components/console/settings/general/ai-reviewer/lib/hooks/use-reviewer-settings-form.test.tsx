import { afterAll, expect, mock, spyOn, test } from 'bun:test'
import { withWindow } from '@/shared/open-window'
import { walkHook } from '@/shared/walk-hook'
import type { ReviewerSettingsForm } from '../types'
import { useReviewerSettingsForm } from './use-reviewer-settings-form'

withWindow()
afterAll(() => {
  mock.restore()
})

const edit = (form: ReviewerSettingsForm) => form.setField('maxTurns', '12')
const enter = (form: ReviewerSettingsForm) => form.save()

test('Enter sends a change once, and nothing where nothing changed', async () => {
  const unanswered = (() => new Promise<Response>(() => {})) as unknown as typeof fetch
  const sent = spyOn(globalThis, 'fetch').mockImplementation(unanswered)
  walkHook(useReviewerSettingsForm, enter)
  await Bun.sleep(0)
  expect(sent).not.toHaveBeenCalled()
  walkHook(useReviewerSettingsForm, edit, enter, enter, enter)
  await Bun.sleep(0)
  expect(sent).toHaveBeenCalledTimes(1)
})
