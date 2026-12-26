import { expect, test } from 'bun:test'
import { assertProductionEnv } from './production'

test('an address of studio without its scheme warns: no decision made there would arrive', () => {
  const production = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgres://x',
    INTERNAL_TOKEN: 't',
  } as const
  const warnsFor = (address: string) =>
    assertProductionEnv({ ...production, WEB_BASE_URL: address }).some((warning) =>
      warning.startsWith('WEB_BASE_URL leads nowhere'),
    )

  expect(warnsFor('studio:3000')).toBe(true)
  expect(warnsFor('http://studio:3000')).toBe(false)
})
