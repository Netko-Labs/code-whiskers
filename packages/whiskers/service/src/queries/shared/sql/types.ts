/** What `db.execute` answers: raw SQL has no types of its own. */
export type Row = Record<string, unknown>
