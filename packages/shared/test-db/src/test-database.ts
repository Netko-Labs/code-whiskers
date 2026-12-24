import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { sql } from 'drizzle-orm'
import type { BunSQLDatabase } from 'drizzle-orm/bun-sql'
import { migrate } from 'drizzle-orm/bun-sql/migrator'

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
  process.env.DATABASE_URL = `postgres://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable`
}

export const migrateTestDatabase = (db: BunSQLDatabase, migrationsFolder: string): Promise<void> =>
  migrate(db, { migrationsFolder })

/** For a `beforeEach`: every table empty again. */
export async function emptyTestDatabase(db: BunSQLDatabase): Promise<void> {
  await db.execute(sql`
    DO $$ BEGIN
      EXECUTE (
        SELECT 'TRUNCATE ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' CASCADE'
        FROM pg_tables WHERE schemaname = 'public'
      );
    END $$
  `)
}
