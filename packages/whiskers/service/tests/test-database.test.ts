import { expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  eventTable,
  issueTable,
  projectKeyTable,
  projectTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { ingestEvent, insertProject } from '../src/mutations'

test('emptying leaves no row behind, and foreign keys hold again right after', async () => {
  await insertProject({ id: '7', name: 'web', publicKey: 'k'.repeat(32) })
  await ingestEvent('7', { event_id: crypto.randomUUID(), level: 'error', message: 'declined' })
  await emptyTestDatabase(db)
  for (const table of [projectTable, projectKeyTable, issueTable, eventTable]) {
    expect(await db.$count(table)).toBe(0)
  }
  const orphan = { projectId: '7', label: 'nobody', publicKey: 'o'.repeat(32) }
  const refusal = await db
    .insert(projectKeyTable)
    .values(orphan)
    .catch((error: Error) => error.cause)
  expect(refusal).toMatchObject({ message: expect.stringContaining('foreign key constraint') })
})
