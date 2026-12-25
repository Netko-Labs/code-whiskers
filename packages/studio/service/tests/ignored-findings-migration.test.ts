import { afterAll, beforeAll, expect, test } from 'bun:test'
import { startTestDatabase } from '@code-whiskers/test-db'
import { SQL } from 'bun'
import { readMigrationFiles } from 'drizzle-orm/migrator'

// A Postgres of its own and every migration: more than a hook's five seconds on a busy machine.
const START_TIMEOUT_MS = 60_000

const HELD_LOCKS = `
  select c.relname || ' ' || l.mode as held
  from pg_locks l join pg_class c on c.oid = l.relation
  where l.pid = pg_backend_pid() and c.relname in ('triage_state', 'memory_note')`

let database: SQL
/** What the migration holds of the two tables after each of its statements. */
const locks: string[][] = []

/** The helper points the whole process at the database it starts; this one is for this file only. */
async function databaseOfItsOwn(): Promise<SQL> {
  const shared = process.env.DATABASE_URL
  await startTestDatabase()
  const own = new SQL(process.env.DATABASE_URL ?? '', { max: 1 })
  if (shared === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = shared
  return own
}

const decided = (scope: string, itemRef: string, status = 'dismissed') =>
  database`insert into triage_state ${database({
    id: crypto.randomUUID(),
    scope,
    item_kind: 'finding',
    item_ref: itemRef,
    status,
  })}`

async function noted(body: string, path: string, over: Record<string, unknown> = {}) {
  const note = { id: crypto.randomUUID(), installation_id: 1, repository_id: 10, body, ...over }
  const row = { kind: 'dont_flag', source: 'review', ...note }
  await database`insert into memory_note ${database(row)}`
  await database`update memory_note set paths = array[${path}] where id = ${note.id}`
  return note.id
}

const linkOf = async (itemRef: string) => {
  const [row] = await database`select memory_note_id from triage_state where item_ref = ${itemRef}`
  return row?.memory_note_id
}

beforeAll(async () => {
  database = await databaseOfItsOwn()
  const migrations = readMigrationFiles({
    migrationsFolder: `${import.meta.dir}/../../repository/src/db/drizzle`,
  })
  const added = migrations.findIndex(({ sql }) => sql.join().includes('"memory_note_id"'))
  for (const statement of migrations.slice(0, added).flatMap(({ sql }) => sql)) {
    await database.unsafe(statement)
  }
  await database`insert into organization (installation_id, login, account_type) values (1, 'Netko', 'Organization')`
  await database`insert into repository (id, installation_id, owner, name) values (10, 1, 'Netko', 'api')`

  await decided('netko/api', 'src/cart.ts:Totals skip the last item')
  await decided('Netko/api', 'src/cart.ts:Rounds down — always')
  await decided('Netko/api', 'src/cart.ts:Dismissed in the console')
  await decided('Netko/web', 'src/cart.ts:Elsewhere')
  await noted('Totals skip the last item — it is a header', 'src/cart.ts', { status: 'retired' })
  expected.reasoned = await noted('Totals skip the last item — on purpose', 'src/cart.ts')
  expected.bare = await noted('Rounds down — always', 'src/cart.ts')
  await noted('Dismissed in the console', 'src/other.ts')
  await noted('Dismissed in the console', 'src/cart.ts', { source: 'human' })
  await noted('Elsewhere', 'src/cart.ts')
  await decided('Netko/api', 'src/cart.ts:Brought back since', 'open')
  expected.standing = await noted('Brought back since — on purpose', 'src/cart.ts')
  await database.begin(async (migration) => {
    for (const statement of migrations[added]?.sql ?? []) {
      await migration.unsafe(statement)
      const held: { held: string }[] = await migration.unsafe(HELD_LOCKS)
      locks.push(held.map((lock) => lock.held))
    }
  })
}, START_TIMEOUT_MS)
afterAll(() => database.end())

const expected: Record<string, string> = {}

// One session is all the test database has, so the deadlock itself cannot be shown here.
test('a deploy waits for whoever has a note in hand before it takes the decisions', () => {
  expect(locks[0]).toEqual(['memory_note ExclusiveLock'])
  expect(locks[1]).toContain('triage_state AccessExclusiveLock')
})

test('a finding ignored before the two were tied is tied to the note that came with it', async () => {
  expect(await linkOf('src/cart.ts:Totals skip the last item')).toBe(expected.reasoned)
  expect(await linkOf('src/cart.ts:Rounds down — always')).toBe(expected.bare)
})

test('one that was brought back before then takes its note out of memory, where it can be put back', async () => {
  const id = expected.standing ?? ''
  expect(await linkOf('src/cart.ts:Brought back since')).toBe(id)
  const retired = await database`select id from memory_note where status = 'retired' and id in (
    select memory_note_id from triage_state)`
  expect(retired.map((note: { id: string }) => note.id)).toEqual([id])
  const activity =
    await database`select note_id, action, actor_label, before, after from memory_activity`
  const note = {
    id,
    installationId: 1,
    repositoryId: 10,
    kind: 'dont_flag',
    body: 'Brought back since — on purpose',
    paths: ['src/cart.ts'],
    source: 'review',
    sourceUrl: null,
    authorUserId: null,
    authorLabel: null,
  }
  expect([...activity]).toEqual([
    {
      note_id: id,
      action: 'retired',
      actor_label: 'whiskers',
      before: { ...note, status: 'active' },
      after: { ...note, status: 'retired' },
    },
  ])
})

test('one without such a note stays on its own', async () => {
  expect(await linkOf('src/cart.ts:Dismissed in the console')).toBeNull()
  expect(await linkOf('src/cart.ts:Elsewhere')).toBeNull()
})
