import { expect, test } from 'bun:test'
import { SQL } from 'bun'
import { startTestDatabase } from '../src'

// A Postgres of its own and every migration: more than the usual five seconds on a busy machine.
const START_TIMEOUT_MS = 60_000

test.each(['studio', 'whiskers'])(
  '%s gives every migration a transaction of its own, so one that waits holds nothing',
  async (app) => {
    await startTestDatabase()
    const script = `${import.meta.dir}/../../../${app}/repository/src/db/migrate.ts`
    const migrate = Bun.spawn(['bun', '--no-env-file', 'run', script], { env: { ...process.env } })
    expect(await migrate.exited).toBe(0)

    const database = new SQL(process.env.DATABASE_URL ?? '', { max: 1 })
    const [applied] = await database`
      select count(*) as migrations, count(distinct xmin::text) as transactions
      from drizzle.__drizzle_migrations
    `
    await database.close()
    expect(Number(applied.migrations)).toBeGreaterThan(20)
    expect(applied.transactions).toBe(applied.migrations)
  },
  START_TIMEOUT_MS,
)
