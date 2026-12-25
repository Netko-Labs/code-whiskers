import { afterAll, beforeAll, expect, mock, spyOn, test } from 'bun:test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { WhiskersProject } from '@/integrations/whiskers'
import type { GeneralForm } from '../types'
import { useProjectGeneral } from './use-project-general'

const PROJECT = { id: '7', name: 'checkout', repository: 'acme/checkout' } as WhiskersProject

beforeAll(() => {
  Object.assign(globalThis, { window: { location: { origin: 'https://studio.test' } } })
})
afterAll(() => {
  mock.restore()
  Reflect.deleteProperty(globalThis, 'window')
})

/** Takes each step while rendering: the server renders again with what it changed. */
function walk(...steps: ((form: GeneralForm) => void)[]): void {
  const Form = () => {
    const form = useProjectGeneral(PROJECT)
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

const rename = (form: GeneralForm) => form.change({ name: 'checkout-api' })
const enter = (form: GeneralForm) => form.save()

test('Enter pressed again while a change is being saved sends nothing', async () => {
  const unanswered = (() => new Promise<Response>(() => {})) as unknown as typeof fetch
  const sent = spyOn(globalThis, 'fetch').mockImplementation(unanswered)
  walk(enter)
  await Bun.sleep(0)
  expect(sent).not.toHaveBeenCalled()
  walk(rename, enter, enter, enter)
  await Bun.sleep(0)
  expect(sent).toHaveBeenCalledTimes(1)
})
