import { expect, test } from 'bun:test'
import { SQL } from 'bun'
import { startTestDatabase, untilTestDatabaseIsFree } from '../src'

// A Postgres of its own and every migration: more than the usual five seconds on a busy machine.
const START_TIMEOUT_MS = 60_000

const APPS = ['studio', 'whiskers']
const scriptOf = (app: string) => `${import.meta.dir}/../../../${app}/repository/src/db/migrate.ts`

test.each(APPS)('%s migrates nothing while it is not told which database', async (app) => {
  const migrate = Bun.spawn(['bun', '--no-env-file', 'run', scriptOf(app)], {
    // Where the driver would look instead: nobody listens there.
    env: { PATH: process.env.PATH ?? '', PGHOST: '127.0.0.1', PGPORT: '1' },
    stderr: 'pipe',
  })
  expect(await new Response(migrate.stderr).text()).toContain('DATABASE_URL is not set')
  expect(await migrate.exited).toBe(1)
})

test.each(APPS)(
  '%s gives every migration a transaction of its own, so one that waits holds nothing',
  async (app) => {
    await startTestDatabase()
    const migrate = Bun.spawn(['bun', '--no-env-file', 'run', scriptOf(app)], {
      env: { ...process.env },
    })
    expect(await migrate.exited).toBe(0)
    await untilTestDatabaseIsFree()

    const database = new SQL(process.env.DATABASE_URL ?? '', { max: 1 })
    // Plain: the one session still has what the script prepared, and Bun 1.5 numbers its statements.
    const [applied] = await database`
      select count(*) as migrations, count(distinct xmin::text) as transactions
      from drizzle.__drizzle_migrations
    `.simple()
    await database.close()
    expect(Number(applied.migrations)).toBeGreaterThan(20)
    expect(applied.transactions).toBe(applied.migrations)
  },
  START_TIMEOUT_MS,
)
