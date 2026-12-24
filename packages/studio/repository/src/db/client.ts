import { drizzle } from 'drizzle-orm/bun-sql'

// Timestamps carry no zone and are read back as UTC, so `now()` has to be UTC on any server.
export const db = drizzle({
  connection: { url: process.env.DATABASE_URL ?? '', connection: { TimeZone: 'UTC' } },
})

export const closeDb = (): Promise<void> => db.$client.close()
