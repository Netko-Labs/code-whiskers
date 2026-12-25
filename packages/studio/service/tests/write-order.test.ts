import { afterAll, beforeAll, expect, test } from 'bun:test'
import {
  memoryNote,
  organization,
  organizationMember,
  repository,
  triageState,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { sql } from 'drizzle-orm'
import { dismissFinding, recordTriageDecision, saveGithubSnapshot } from '../src/mutations'

const NETKO = { accountId: 900, login: 'netko', accountType: 'Organization' as const }
const API = { id: 10, owner: 'netko', name: 'api' }
const [FILE, TITLE] = ['src/cart.ts', 'Totals skip the last item']

beforeAll(async () => {
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'juan', name: 'juan', email: 'juan@netko.test' })
  await db.insert(organization).values({ ...NETKO, installationId: 1 })
  await db.insert(organizationMember).values({ installationId: 1, userId: 'juan' })
  await db.insert(repository).values({ ...API, installationId: 1 })
  await db.execute(sql`CREATE TABLE written (at serial, name text)`)
  await db.execute(sql`
    CREATE FUNCTION note_write() RETURNS trigger LANGUAGE plpgsql AS
    'BEGIN INSERT INTO written (name) VALUES (TG_TABLE_NAME); RETURN NULL; END'`)
  for (const table of [triageState, memoryNote]) {
    await db.execute(sql`
      CREATE TRIGGER note_write AFTER INSERT OR UPDATE ON ${table}
      FOR EACH STATEMENT EXECUTE FUNCTION note_write()`)
  }
})
afterAll(async () => {
  await db.execute(sql`DROP FUNCTION note_write CASCADE`)
  await db.execute(sql`DROP TABLE written`)
})

/** The two tables in the order `work` first writes them. */
async function written(work: Promise<unknown>): Promise<string[]> {
  await work
  const rows = await db.execute<{ name: string }>(sql`SELECT name FROM written ORDER BY at`)
  await db.execute(sql`DELETE FROM written`)
  return [...new Set(rows.map(({ name }) => name))]
}

// The test database has one session: it shows who writes what first, not who waits for whom.
test('a decision is written before its note, also when the App is installed anew', async () => {
  const order = ['triage_state', 'memory_note']
  const learn = { body: TITLE, sourceUrl: 'https://github.com/netko/api/pull/41', actor: 'ana' }
  const ignored = { repo: 'netko/api', file: FILE, title: TITLE, note: 'ignored by @ana', learn }
  expect(await written(dismissFinding(ignored))).toEqual(order)

  const finding = { scope: 'netko/api', itemKind: 'finding' as const, itemRef: `${FILE}:${TITLE}` }
  const broughtBack = recordTriageDecision('juan', { ...finding, status: 'open' })
  expect(await written(broughtBack)).toEqual(order)

  const anew = saveGithubSnapshot('juan', {
    organizations: [{ ...NETKO, installationId: 2 }],
    repositories: [{ ...API, installationId: 2 }],
    installed: [{ installationId: 2, repositoryIds: [API.id] }],
    unreadInstallationIds: [],
  })
  expect(await written(anew)).toEqual(order)
})
