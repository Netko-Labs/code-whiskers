import { expect, test } from 'bun:test'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/bun-sql'
import { databaseOfItsOwn, emptyTestDatabase, migrateTestDatabase, startTestDatabase } from '../src'

// Starting a Postgres takes more than the usual five seconds on a busy machine.
const START_TIMEOUT_MS = 60_000

test(
  'a test database is emptied, any other one is left alone',
  async () => {
    await startTestDatabase()
    const db = drizzle(process.env.DATABASE_URL ?? '')
    const notes = () => db.execute(sql`select id from note`)
    await db.execute(sql`create table note (id int)`)
    await db.execute(sql`insert into note values (1)`)

    await db.execute(sql`
      create function public.version() returns text language sql as $$ select 'PostgreSQL 17.2' $$
    `)
    await db.execute(sql`set search_path to public, pg_catalog`)
    await expect(migrateTestDatabase(db, 'migrations')).rejects.toThrow('not a test database')
    await expect(emptyTestDatabase(db)).rejects.toThrow('not a test database')
    expect(await notes()).toHaveLength(1)

    await db.execute(sql`reset search_path`)
    await emptyTestDatabase(db)
    expect(await notes()).toHaveLength(0)
  },
  START_TIMEOUT_MS,
)

test(
  'a query answers at once inside `expect(promise).rejects`, where Bun sleeps until it is woken',
  async () => {
    const database = await databaseOfItsOwn()
    const brokenAfter = async (queries: number) => {
      for (let nth = 0; nth < queries; nth += 1) await database`select ${nth}::int`
      throw new Error('broken')
    }
    await database`select 1`
    const startedAt = performance.now()
    await expect(brokenAfter(20)).rejects.toThrow('broken')
    expect(performance.now() - startedAt).toBeLessThan(2_000)
    await database.close()
  },
  START_TIMEOUT_MS,
)
