import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

/**
 * For tests: takes the steps one after the other on what the hook answers, and gives back its last
 * answer. Each is taken while rendering: the server renders again with what a step has set.
 */
export function walkHook<Answer extends object>(
  useIt: () => Answer,
  ...steps: ((answer: Answer) => void)[]
): Answer {
  let answer: Answer | undefined
  const Walk = () => {
    answer = useIt()
    const [step, setStep] = useState(0)
    if (step < steps.length) {
      steps[step]?.(answer)
      setStep(step + 1)
    }
    return null
  }
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <Walk />
    </QueryClientProvider>,
  )
  if (!answer) throw new Error('nothing was rendered')
  return answer
}
