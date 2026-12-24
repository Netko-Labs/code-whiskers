import { beforeAll, expect, test } from 'bun:test'
import { startTestDatabase } from '@code-whiskers/test-db'
import { SQL } from 'bun'
import { readMigrationFiles } from 'drizzle-orm/migrator'

type Step = { statement: string; locks: string[] }

const HELD_LOCKS = `
  select c.relname || ' ' || l.mode as held
  from pg_locks l join pg_class c on c.oid = l.relation
  where l.pid = pg_backend_pid() and c.relname in ('review', 'finding')`

// A Postgres of its own and every migration: more than a hook's five seconds on a busy machine.
const START_TIMEOUT_MS = 60_000

const steps: Step[] = []
let database: SQL

/** The helper points the whole process at the database it starts; this one is for this file only. */
async function databaseOfItsOwn(): Promise<SQL> {
  const shared = process.env.DATABASE_URL
  await startTestDatabase()
  const own = new SQL(process.env.DATABASE_URL ?? '', { max: 1 })
  if (shared === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = shared
  return own
}

/** What the release before the migration writes: none of the columns the migration adds. */
const reviewPush = (
  repo: string,
  pr: number,
  sha: string,
  title: string,
  at: string,
  done?: string,
) =>
  database`insert into review ${database({
    id: crypto.randomUUID(),
    owner: 'netko-labs',
    repo,
    pr_number: pr,
    head_sha: sha,
    title,
    status: done ? 'completed' : 'running',
    created_at: `2026-12-01 ${at}`,
    completed_at: done ? `2026-12-01 ${done}` : null,
  })}`

beforeAll(async () => {
  const migrations = readMigrationFiles({
    migrationsFolder: `${import.meta.dir}/../../repository/src/db/drizzle`,
  })
  const added = migrations.findIndex(({ sql }) =>
    sql.join().includes('CREATE TABLE "pull_request"'),
  )
  database = await databaseOfItsOwn()
  for (const statement of migrations.slice(0, added).flatMap(({ sql }) => sql)) {
    await database.unsafe(statement)
  }

  await reviewPush('api', 1, 'aaa', 'First title', '10:00', '10:30')
  await reviewPush('api', 1, 'bbb', 'Second title', '10:05', '10:10')
  await reviewPush('api', 2, 'ccc', 'Same head twice', '11:00', '11:05')
  await reviewPush('api', 2, 'ccc', 'Same head twice', '11:10', '11:15')
  await reviewPush('api', 3, '', 'No head, still running', '12:00')
  await reviewPush('web', 1, 'ddd', 'Same number elsewhere', '13:00', '13:05')

  await database.begin(async (migration) => {
    for (const statement of migrations[added]?.sql ?? []) {
      await migration.unsafe(statement)
      const locks: { held: string }[] = await migration.unsafe(HELD_LOCKS)
      steps.push({ statement, locks: locks.map(({ held }) => held) })
    }
  })
}, START_TIMEOUT_MS)

test('reviews can be read while pull requests are copied from them, and none slips past the copy', () => {
  const copy = steps.find(({ statement }) => statement.includes('INSERT INTO "pull_request"'))
  expect(copy?.locks).toContain('review ShareLock')
  expect(copy?.locks).not.toContain('review AccessExclusiveLock')
})

test('findings are locked before reviews, as a worker that writes a finding locks them', () => {
  const firstLockOf = (table: string) =>
    steps.findIndex(({ locks }) => locks.some((held) => held.startsWith(table)))
  expect(firstLockOf('finding')).toBeGreaterThan(-1)
  expect(firstLockOf('finding')).toBeLessThan(firstLockOf('review'))
})

test('every pull request reviewed so far gets one row, from its newest push', async () => {
  const rows = await database`
    select repo, number, head_sha, title, updated_at::text, state, synced_at
    from pull_request order by repo, number`.values()
  expect([...rows]).toEqual([
    ['api', 1, 'bbb', 'Second title', '2026-12-01 10:10:00', 'open', null],
    ['api', 2, 'ccc', 'Same head twice', '2026-12-01 11:15:00', 'open', null],
    ['api', 3, '', 'No head, still running', '2026-12-01 12:00:00', 'open', null],
    ['web', 1, 'ddd', 'Same number elsewhere', '2026-12-01 13:05:00', 'open', null],
  ])
})

test('the previous worker can still write a review', async () => {
  await reviewPush('api', 4, 'eee', 'Written after the migration', '14:00')
  const [review] = await database`
    select memory_skipped, unread_files, repository_id from review where pr_number = 4`
  expect(review).toEqual({ memory_skipped: [], unread_files: [], repository_id: null })
})
