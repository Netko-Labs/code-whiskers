import { migrateTestDatabase, startTestDatabase } from '@code-whiskers/test-db'

process.env.ENCRYPTION_KEY = 'encryption-key-for-tests'
await startTestDatabase()
const { db } = await import('@code-whiskers/studio-repository')
await migrateTestDatabase(db, `${import.meta.dir}/../../../repository/src/db/drizzle`)
