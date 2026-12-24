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

test('also not when there are more of them than fit', () => {
  const minutes = (count: number) => new Date(Date.UTC(2026, 9, 5, 10) - count * 60_000)
  const names = ['dev', 'load', 'production', 'qa', 'staging']
  const rows = names.map((_, turn) => {
    const heard = names.map((environment, index) => ({
      environment,
      version: '1.0.0',
      lastSeen: minutes((index + turn) % names.length),
    }))
    const old = { environment: 'archive', version: '0.9.0', lastSeen: minutes(61 + turn) }
    const runs = [...heard, old].sort((a, b) => b.lastSeen.getTime() - a.lastSeen.getTime())
    const html = renderToStaticMarkup(<ServiceRuns runs={runs} />)
    return [...html.matchAll(/class="truncate">([^<]+)</g)].map(([, name]) => name)
  })
  expect(rows).toEqual(names.map(() => ['dev', 'load', 'production', 'qa']))
})
