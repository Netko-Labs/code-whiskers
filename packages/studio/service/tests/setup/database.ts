import { migrateTestDatabase, startTestDatabase } from '@code-whiskers/test-db'

process.env.ENCRYPTION_KEY = 'encryption-key-for-tests'
// better-auth knows a provider only with these, and asks it for tokens under this name.
process.env.GITHUB_CLIENT_ID = 'client-for-tests'
process.env.GITHUB_CLIENT_SECRET = 'secret-for-tests'
await startTestDatabase()
const { db } = await import('@code-whiskers/studio-repository')
await migrateTestDatabase(db, `${import.meta.dir}/../../../repository/src/db/drizzle`)
