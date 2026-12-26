import { readMigrationFiles } from 'drizzle-orm/migrator'
import { PgDialect, type PgSession } from 'drizzle-orm/pg-core'
import { db } from './client'

// Without an address the driver would look for a database on this machine.
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')

// Runs from source (bun run src/db/migrate.ts) and from the deploy bundle
// ({out}/migrate/migrate.js) — the drizzle folder travels next to this file.
const config = { migrationsFolder: `${import.meta.dir}/drizzle` }
// SAFETY: the session of a database without relations; only their types differ.
const session = db._.session as PgSession
const postgres = new PgDialect()
// A transaction each: one that waits for the release still running must not hold what another locked.
for (const migration of readMigrationFiles(config)) {
  await postgres.migrate([migration], session, config)
}
console.log('✅ migrations applied')
process.exit(0)
