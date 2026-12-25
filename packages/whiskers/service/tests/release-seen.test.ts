import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { releaseCommitTable, releaseTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { insertProject } from '../src/mutations/tracker/create-project'
import { ingestEvent } from '../src/mutations/tracker/ingest-event'
import * as client from '../src/review/github/client'
import { eventually } from './support/eventually'

const SHA = '4f2a9c1'

let projectId: string
const send = (release: string) => ingestEvent(projectId, { message: 'Boom', release })

beforeEach(async () => {
  await emptyTestDatabase(db)
  projectId = crypto.randomUUID()
  await insertProject({
    id: projectId,
    name: 'shop',
    repository: 'acme/shop',
    publicKey: 'a'.repeat(32),
  })
})
afterEach(() => mock.restore())

describe('the release an event names', () => {
  test('is known from then on, however soon it comes after another one', async () => {
    for (const version of ['1.0.0', '1.1.0', '1.0.0']) await send(version)
    await eventually(async () => {
      const known = await db
        .select({ projectId: releaseTable.projectId, version: releaseTable.version })
        .from(releaseTable)
        .orderBy(releaseTable.version)
      expect(known).toEqual([
        { projectId, version: '1.0.0' },
        { projectId, version: '1.1.0' },
      ])
    })
  })

  test('has its commits read from GitHub the first time, before anybody opens its page', async () => {
    const request = mock(async (_route: string, { ref }: { ref: string }) => ({
      data: {
        sha: ref,
        commit: { message: 'Count in cents (#7)', author: { name: 'Ana', date: '2026-10-01' } },
        files: [{ filename: 'src/cart.ts' }],
      },
    }))
    spyOn(client, 'octokitFor').mockResolvedValue({ request } as never)
    await send(`web@${SHA}`)
    await send(`web@${SHA}`)
    await eventually(async () =>
      expect(await db.select().from(releaseCommitTable)).toMatchObject([
        { sha: SHA, authorName: 'Ana', prNumber: 7, files: ['src/cart.ts'] },
      ]),
    )
    expect(request).toHaveBeenCalledTimes(1)
  })
})
