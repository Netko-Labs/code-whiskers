import { SQL } from 'bun'

/** Asks one thing over a connection of its own, and leaves nothing open that a drop waits for. */
export async function query<Row>(url: string, statement: string): Promise<Row[]> {
  const database = new SQL(url, { max: 1 })
  try {
    return await database.unsafe(statement)
  } finally {
    await database.close()
  }
}
