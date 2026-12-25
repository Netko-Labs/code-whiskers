import { beforeAll, expect, test } from 'bun:test'
import { startTestDatabase } from '@code-whiskers/test-db'
import { SQL } from 'bun'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { REVIEW_STATE_LOCK } from '../src/shared/review-state/constants'

type Step = { statement: string; locks: string[] }

const HELD_LOCKS = `
  select coalesce(c.relname, 'advisory ' || l.objid) || ' ' || l.mode as held
  from pg_locks l left join pg_class c on c.oid = l.relation
  where l.pid = pg_backend_pid() and (c.relname in ('review', 'finding') or l.locktype = 'advisory')`

// A Postgres of its own and every migration: more than a hook's five seconds on a busy machine.
const START_TIMEOUT_MS = 60_000

let steps: Step[] = []
let stepsOfRecheck: Step[] = []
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

/** Runs one migration as a deploy does, in a transaction, and notes the locks after each statement. */
async function run(statements: string[]): Promise<Step[]> {
  const taken: Step[] = []
  await database.begin(async (migration) => {
    for (const statement of statements) {
      await migration.unsafe(statement)
      const locks: { held: string }[] = await migration.unsafe(HELD_LOCKS)
      taken.push({ statement, locks: locks.map(({ held }) => held) })
    }
  })
  return taken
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
  const having = (text: string) =>
    migrations.findIndex(({ sql: statements }) => statements.join().includes(text))
  const added = having('CREATE TABLE "pull_request"')
  const recheck = having('ADD COLUMN "recheck"')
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

  steps = await run(migrations[added]?.sql ?? [])
  await run(migrations.slice(added + 1, recheck).flatMap(({ sql }) => sql))
  stepsOfRecheck = await run(migrations[recheck]?.sql ?? [])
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

// One session is all the test database has, so the deadlocks themselves cannot be shown here.
test('a change to both tables lets every write and every read of them end before it takes both', () => {
  const [turn, writes, all] = stepsOfRecheck.map(({ locks }) => locks.toSorted())
  const ours = `advisory ${REVIEW_STATE_LOCK} ExclusiveLock`
  expect(turn).toEqual([ours])
  expect(writes).toEqual([ours, 'finding ShareRowExclusiveLock', 'review ShareRowExclusiveLock'])
  expect(all).toEqual(
    expect.arrayContaining(['finding AccessExclusiveLock', 'review AccessExclusiveLock']),
  )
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
