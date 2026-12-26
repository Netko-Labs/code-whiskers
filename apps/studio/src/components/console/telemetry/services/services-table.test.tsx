import { expect, test } from 'bun:test'
import type { WhiskersServiceStats } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import type { ServicesState } from './lib'
import { ServicesTable } from './services-table'

const point = { requests: 0, errors: 0, p50Ms: null, p95Ms: null, logs: 0, logErrors: 0 }
const service = (name: string, patch: Partial<WhiskersServiceStats>) =>
  ({
    ...point,
    service: name,
    owner: null,
    repositories: ['acme/checkout'],
    runs: [],
    lastSeen: new Date(),
    points: [point, point],
    ...patch,
  }) as WhiskersServiceStats

const SERVICES = [
  service('gateway', { requests: 12, logs: 3 }),
  service('jobs', { logs: 40 }),
  service('silent', {}),
]
const STATE = {
  search: { environment: 'production', sort: 'name', q: 'a' },
  update: () => {},
  isStale: false,
} as unknown as ServicesState

const PAGE = { from: new Date(0), to: new Date(2_000), stepMs: 1_000, services: SERVICES }
const render = (services = SERVICES) =>
  renderPage(<ServicesTable state={STATE} page={PAGE} services={services} />)

test('the keys find each service, and its first link opens what it did', async () => {
  const html = await render()

  // The slider above the rows has Home and End of its own.
  const [head = '', body = ''] = html.split('<tbody')
  expect(head).toContain('role="slider"')
  expect(body.match(/^ data-slot="data-list"/)).toHaveLength(1)

  const rows = body.split('<tr data-slot="data-row"').slice(1)
  const firstLinks = rows.map((row) => row.match(/href="([^"]+)"[^>]*>([^<]+)</)?.slice(1))
  const window = 'environment=production&amp;range=24h'
  expect(firstLinks).toEqual([
    [`/console/traces?${window}&amp;service=gateway`, 'gateway'],
    [`/console/live-logs?${window}&amp;service=jobs`, 'jobs'],
    [`/console/traces?${window}&amp;service=silent`, 'silent'],
  ])
})

test('a press opens the service anywhere in its row but on what says or does something else', async () => {
  const [, row = ''] = (await render()).split('<tr data-slot="data-row"')
  const [name = '', repository = '', ...figures] = row.match(/<a [^>]*>/g) ?? []
  const charts = row.match(/<div[^>]*data-plot[^>]*>/g) ?? []
  const [heard = ''] = row.match(/<time [^>]*>/) ?? []
  expect([figures.length, charts.length]).toEqual([2, 3])

  expect(name).toContain('after:inset-0')
  for (const over of [heard, ...figures, ...charts]) expect(over).toContain('z-[1]')
  // A finger that misses a chart must not leave the page, nor one on the name find the repository.
  for (const chart of charts) expect(chart).toContain('tap-area')
  // Those areas would cover the numbers over them.
  expect(row.match(/pointer-coarse:gap-4/g)).toHaveLength(charts.length)
  expect(repository).toMatch(/z-\[2\] .*pointer-coarse:pb-6/)
  expect(repository).not.toContain('tap-room')
})

test('a row says who answers for the service, and which version runs where', async () => {
  const run = (environment: string, version: string) => ({
    environment,
    version,
    lastSeen: new Date(),
  })
  const runs = [run('staging', '2.4.0-rc.1'), run('production', '2.3.1')]
  const html = await render([service('refunds', { owner: 'payments', runs })])
  const [, row = ''] = html.split('<tr data-slot="data-row"')
  const said = row.replace(/<[^>]*>/g, '|').replace(/\|+/g, '|')
  expect(said).toContain('refunds|payments, |acme/checkout|production|2.3.1|staging|2.4.0-rc.1|')
})
