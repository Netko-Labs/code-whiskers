import { migrateTestDatabase, startTestDatabase } from '@code-whiskers/test-db'

await startTestDatabase()
export const { db } = await import('@code-whiskers/studio-repository')
await migrateTestDatabase(db, `${import.meta.dir}/../../../repository/src/db/drizzle`)
