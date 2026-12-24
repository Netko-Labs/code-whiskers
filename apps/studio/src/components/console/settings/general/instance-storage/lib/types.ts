export type StoredTable = {
  table: string
  bytes: number
  rows: number
  /** The planner's estimate: counting a table this large would scan it. */
  isEstimate?: boolean
  oldest: Date | null
}

/** What one of the two databases said it holds. */
export type DatabaseSize = {
  databaseBytes: number
  stores: StoredTable[]
}

export type StoreRow = Omit<StoredTable, 'table' | 'rows'> & {
  /** Null for the rest of the database, which no one lists by name. */
  table: string | null
  rows: number | null
  /** 0 to 1, of its own database. */
  share: number
}

export type DatabaseName = 'Whiskers' | 'Studio'

export type DatabaseState = {
  name: DatabaseName
  size: DatabaseSize | undefined
  isLoading: boolean
  isError: boolean
  retry: () => void
}

export type DatabaseTablesProps = {
  database: DatabaseState
  isInitiallyOpen?: boolean
}

export type StoreTableProps = {
  rows: StoreRow[]
}
