import { SQL } from 'bun'

/** Postgres' codes for a table and for a column that does not exist. */
const NOT_THERE = ['42P01', '42703']

/** What a database that was not migrated says no with. Any other error has another reason. */
export const isNotMigrated = (error: unknown): boolean =>
  error instanceof SQL.PostgresError && NOT_THERE.includes(error.errno ?? '')

/** Asks one thing over a connection of its own, and leaves nothing open that a drop waits for. */
export async function query<Row>(url: string, statement: string): Promise<Row[]> {
  const database = new SQL(url, { max: 1 })
  try {
    return await database.unsafe(statement)
  } finally {
    await database.close()
  }
}
