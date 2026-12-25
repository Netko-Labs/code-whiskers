import { expect, spyOn, test } from 'bun:test'
import { redirect } from '@tanstack/react-router'
import { startInstance } from './start'

const asked = 'https://studio.test/v1/issues?q=mine'

// As in production: from Bun 1.5 on a test counts as development.
Object.assign(import.meta.env, { DEV: '' })

/** What the outermost middleware makes of a server route that throws. */
async function answerTo(thrown: unknown, request = new Request(asked)) {
  const { requestMiddleware = [] } = await startInstance.getOptions()
  const outermost = requestMiddleware[0]?.options.server
  if (!outermost) throw new Error('studio starts without its error middleware')
  const next = () => Promise.reject(thrown)
  const route = { request, pathname: '/v1/issues', context: undefined } as const
  return outermost({ ...route, next, handlerType: 'router' })
}

test('a server route that breaks is answered here: thrown on, it would be printed whole', async () => {
  const printed = spyOn(console, 'error')
  const answer = await answerTo(new Error('no session'))
  if (!(answer instanceof Response)) throw new Error('the route is not answered')
  expect(answer.status).toBe(500)
  expect(answer.headers.get('content-type')).toBe('text/plain; charset=utf-8')
  expect(printed).not.toHaveBeenCalled()
  printed.mockRestore()
})

test('neither a redirect nor somebody who left is a fault, and both go on', async () => {
  const away = redirect({ to: '/sign-in' })
  await expect(answerTo(away)).rejects.toBe(away)

  const left = new Request(asked, { signal: AbortSignal.abort() })
  await expect(answerTo(left.signal.reason, left)).rejects.toBe(left.signal.reason)
})
