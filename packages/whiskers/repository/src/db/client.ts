import { drizzle } from 'drizzle-orm/bun-sql'

/**
 * UTC, because timestamps carry no zone and are read back as UTC, `now()` included. And a plan per
 * query: left to itself, Postgres stops looking at the values of a statement it has run five times.
 * A read over a time window then gets a plan made for a handful of rows, and over a week of spans
 * that plan does not finish.
 */
const SESSION = { TimeZone: 'UTC', plan_cache_mode: 'force_custom_plan' }

export const db = drizzle({
  connection: { url: process.env.DATABASE_URL ?? '', connection: SESSION },
})

export const closeDb = (): Promise<void> => db.$client.close()
