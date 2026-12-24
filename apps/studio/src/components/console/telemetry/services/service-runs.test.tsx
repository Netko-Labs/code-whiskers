import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ServiceRuns } from './service-runs'

test('a service with an environment per branch names four of them and how many more', () => {
  const runs = Array.from({ length: 9 }, (_, index) => ({
    environment: `pr-${index}`,
    version: '1.0.0',
    lastSeen: new Date(),
  }))
  const html = renderToStaticMarkup(<ServiceRuns runs={runs} />)
  expect(html).toContain('pr-3')
  expect(html).toContain('and 5 more')
  expect(html).toContain('title="pr-4 1.0.0')
  expect(renderToStaticMarkup(<ServiceRuns runs={runs.slice(0, 4)} />)).not.toContain('more')
})

test('environments that take turns to report do not trade places', () => {
  const [production, staging] = ['production', 'staging'].map((environment) => ({
    environment,
    version: '1.0.0',
    lastSeen: new Date(),
  }))
  if (!production || !staging) throw new Error('two runs')
  const [first, second] = [
    [production, staging],
    [staging, production],
  ].map((runs) => renderToStaticMarkup(<ServiceRuns runs={runs} />))
  expect(second).toBe(first)
})
