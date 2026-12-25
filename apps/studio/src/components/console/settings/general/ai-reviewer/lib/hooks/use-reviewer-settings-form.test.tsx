import { afterAll, beforeAll, expect, mock, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReviewerSettingsForm } from '../types'
import { useReviewerSettingsForm } from './use-reviewer-settings-form'

beforeAll(() => {
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
})
afterAll(() => {
  mock.restore()
  Reflect.deleteProperty(globalThis, 'window')
})

/** Takes each step while rendering: the server renders again with what it changed. */
function walk(...steps: ((form: ReviewerSettingsForm) => void)[]): void {
  const Form = () => {
    const form = useReviewerSettingsForm()
    const [step, setStep] = useState(0)
    if (step < steps.length) {
      steps[step]?.(form)
      setStep(step + 1)
    }
    return null
  }
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <Form />
    </QueryClientProvider>,
  )
}

const edit = (form: ReviewerSettingsForm) => form.setField('maxTurns', '12')
const enter = (form: ReviewerSettingsForm) => form.save()

test('Enter sends a change once, and nothing where nothing changed', async () => {
  const unanswered = (() => new Promise<Response>(() => {})) as unknown as typeof fetch
  const sent = spyOn(globalThis, 'fetch').mockImplementation(unanswered)
  walk(enter)
  await Bun.sleep(0)
  expect(sent).not.toHaveBeenCalled()
  walk(edit, enter, enter, enter)
  await Bun.sleep(0)
  expect(sent).toHaveBeenCalledTimes(1)
})
