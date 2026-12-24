import { expect, test } from 'bun:test'
import { LogFilterSchema, TraceParamsSchema } from '@code-whiskers/whiskers-domain'
import { logFilterOf } from '../src/shared'

test('nothing a log query asks for is dropped before the read, which would then answer more', () => {
  const query = LogFilterSchema.parse({
    projectId: '7,8',
    environment: 'production',
    from: '1000',
    to: '2000',
    service: 'web',
    levels: 'error,warn',
    q: 'refused',
    traceId: 't1',
    spanId: 's1',
    attrs: '{"region":"eu"}',
  })
  expect(Object.keys(query).length).toBe(Object.keys(LogFilterSchema.shape).length)
  expect(logFilterOf(query)).toEqual({
    projectIds: ['7', '8'],
    environment: 'production',
    from: new Date(1000),
    to: new Date(2000),
    service: 'web',
    levels: ['error', 'warn'],
    query: 'refused',
    traceId: 't1',
    spanId: 's1',
    attrs: { region: 'eu' },
  })
})

test('an attribute can be asked for by a name as long as a Kubernetes label', () => {
  const attrs = { [`k8s.pod.label.${'team.'.repeat(30)}example.com/release`]: 'stable' }
  expect(LogFilterSchema.parse({ attrs: JSON.stringify(attrs) }).attrs).toEqual(attrs)
})

test('what Postgres cannot be asked is a bad request, not a failed one', () => {
  const refused = [
    { q: 'a\0b' },
    { projectId: '\0' },
    { attrs: String.raw`{"region":"\u0000"}` },
    { attrs: String.raw`{"reg\u0000ion":"eu"}` },
    { from: '9'.repeat(15) },
    { to: '9'.repeat(16) },
  ]
  for (const query of refused) expect(LogFilterSchema.safeParse(query).success).toBe(false)
  expect(TraceParamsSchema.safeParse({ traceId: '\0' }).success).toBe(false)
})
