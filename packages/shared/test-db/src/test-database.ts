import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { SQL } from 'bun'
import { sql } from 'drizzle-orm'
import type { BunSQLDatabase } from 'drizzle-orm/bun-sql'
import { migrate } from 'drizzle-orm/bun-sql/migrator'

const WAKES_EVERY_MS = 2

let latest: PGLiteSocketServer | undefined
let alarm: Timer | undefined

/**
 * Points `DATABASE_URL` at a Postgres inside this process, reached over a socket so queries run
 * through the driver production uses. Belongs in a `bun test` preload: the URL must be set before
 * anything imports a repository package, which also keeps tests off a developer's own database.
 *
 * PGlite has a single session, so the repository's `db` has to stay its only client: a second one
 * collides with the prepared statements of the first. Raise `maxConnections` for clients that send
 * plain statements and leave, because the next one can knock before the last is seen to be gone.
 */
export async function startTestDatabase({ maxConnections = 1 } = {}): Promise<void> {
  const db = await PGlite.create()
  const server = new PGLiteSocketServer({ db, host: '127.0.0.1', port: 0, maxConnections })
  await server.start()
  latest = server
  // An answer out of this process does not wake Bun's event loop: inside `expect(promise).rejects` a
  // query slept until some timer went off, for seconds.
  alarm ??= setInterval(() => {}, WAKES_EVERY_MS)
  alarm.unref()
  process.env.DATABASE_URL = `postgres://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`
}

/**
 * For whoever connects after a script that had the one connection: the script has ended a moment
 * before the server sees that it is gone, and until then the next is turned away.
 */
export async function untilTestDatabaseIsFree(): Promise<void> {
  while (latest?.getStats().activeConnections) await Bun.sleep(1)
}

/** Another one, for a file that runs the migrations itself: only the client it gets leads there. */
export async function databaseOfItsOwn(): Promise<SQL> {
  const shared = process.env.DATABASE_URL
  await startTestDatabase()
  const own = new SQL(process.env.DATABASE_URL ?? '', { max: 1 })
  if (shared === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = shared
  return own
}

export async function migrateTestDatabase(
  db: BunSQLDatabase,
  migrationsFolder: string,
): Promise<void> {
  await assertIsTestDatabase(db)
  await migrate(db, { migrationsFolder })
}

/**
 * For a `beforeEach`: every table empty again. `TRUNCATE` does eight times the work, because it
 * gives each table and index a new file. Foreign keys look away for this one statement, so the
 * order of the tables does not matter.
 */
export async function emptyTestDatabase(db: BunSQLDatabase): Promise<void> {
  await assertIsTestDatabase(db)
  await db.execute(sql`
    DO $$ DECLARE name text; BEGIN
      PERFORM set_config('session_replication_role', 'replica', true);
      FOR name IN
        SELECT format('%I.%I', schemaname, tablename) FROM pg_tables WHERE schemaname = 'public'
      LOOP
        EXECUTE 'DELETE FROM ' || name;
      END LOOP;
    END $$
  `)
}

/**
 * `bun test` in another folder than the package's skips the preload, and without the flags of its
 * `test` script something else may open `db` first. Then it is a developer's own database.
 */
async function assertIsTestDatabase(db: BunSQLDatabase): Promise<void> {
  const [server] = await db.execute<{ version: string }>(sql`select version()`)
  if (!server?.version.includes('PGlite')) {
    throw new Error('not a test database: use `bun run test` in the folder of the package')
  }
}
