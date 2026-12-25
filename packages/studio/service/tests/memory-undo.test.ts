import { beforeEach, describe, expect, test } from 'bun:test'
import {
  memoryActivity,
  memoryNote,
  organization,
  organizationMember,
  repository,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq, isNull } from 'drizzle-orm'
import {
  createMemoryNote,
  deleteMemoryNote,
  markMemoryUsed,
  undoMemoryActivity,
  updateMemoryNote,
} from '../src/mutations'
import { getMemoryForUser } from '../src/queries'

const NETKO = 1
const API = 10

const NOTE = {
  installationId: NETKO,
  repositoryId: API,
  kind: 'rule' as const,
  body: 'Imports go through the barrel.',
  paths: ['src/**'],
}

async function addNote(): Promise<string> {
  const created = await createMemoryNote('juan', NOTE)
  if (!created) throw new Error('not created')
  return created.id
}

const undo = async (userId: string, activityId: string) =>
  (await undoMemoryActivity(userId, activityId)).outcome
const noteOf = async (id: string) => (await getMemoryForUser('juan')).find((note) => note.id === id)
const undoneCount = () => db.$count(memoryActivity, eq(memoryActivity.action, 'undone'))
const connectRepository = () =>
  db.insert(repository).values({ id: API, installationId: NETKO, owner: 'netko', name: 'api' })

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db
    .insert(user)
    .values(['juan', 'stranger'].map((id) => ({ id, name: id, email: `${id}@netko.test` })))
  await db
    .insert(organization)
    .values({ installationId: NETKO, login: 'netko', accountType: 'Organization' })
  await db.insert(organizationMember).values({ installationId: NETKO, userId: 'juan' })
  await connectRepository()
})

test('saving a note as it was, or retiring it twice at once, records nothing more', async () => {
  const id = await addNote()
  const before = await noteOf(id)
  const { kind, body, paths, repositoryId } = NOTE
  const untouched = await updateMemoryNote('juan', id, { kind, body, paths, repositoryId })
  expect(untouched).toEqual({ activityId: null, findings: null })
  expect(await noteOf(id)).toEqual(before as never)

  const retire = () => updateMemoryNote('juan', id, { status: 'retired' })
  const answers = await Promise.all([retire(), retire()])
  expect(answers.filter((answer) => answer?.activityId)).toHaveLength(1)
  expect(await db.$count(memoryActivity)).toBe(2)
})

// The test database has one session: that both count can be shown here, not that neither waits.
test('two reviews that read the same notes at once, each in its own order, both count', async () => {
  const ids = [await addNote(), await addNote(), await addNote()]
  await Promise.all([markMemoryUsed(ids), markMemoryUsed(ids.toReversed())])
  const notes = await getMemoryForUser('juan')
  expect(notes.map(({ uses }) => uses)).toEqual([2, 2, 2])
})

describe('undoing a deletion', () => {
  test('the answer to the delete is what undoes it, and the note comes back whole', async () => {
    const id = await addNote()
    await markMemoryUsed([id])
    await markMemoryUsed([id])
    const before = await noteOf(id)

    const change = await deleteMemoryNote('juan', id)
    expect(await noteOf(id)).toBeUndefined()
    expect(await undo('juan', change?.activityId as string)).toBe('done')
    expect(await noteOf(id)).toEqual({ ...before, updatedAt: expect.any(Date) } as never)
    expect(before?.uses).toBe(2)
  })

  test('works once, and not for someone outside the installation', async () => {
    const change = await deleteMemoryNote('juan', await addNote())
    const activityId = change?.activityId as string
    expect(await undo('stranger', activityId)).toBe('missing')
    expect(await undo('juan', activityId)).toBe('done')
    expect(await undo('juan', activityId)).toBe('already-undone')
  })

  test('two people undoing it at once put back one note, and one of them is told', async () => {
    const id = await addNote()
    const activityId = (await deleteMemoryNote('juan', id))?.activityId as string
    const both = [undo('juan', activityId), undo('juan', activityId)]
    expect((await Promise.all(both)).sort()).toEqual(['already-undone', 'done'])
    expect(await undoneCount()).toBe(1)
    expect(await noteOf(id)).toBeDefined()
  })

  test('a note of a repository that was disconnected waits until it is back', async () => {
    const id = await addNote()
    const activityId = (await deleteMemoryNote('juan', id))?.activityId as string
    await db.delete(repository).where(eq(repository.id, API))
    expect(await undo('juan', activityId)).toBe('repository-gone')
    expect(await undoneCount()).toBe(0)
    await connectRepository()
    expect(await undo('juan', activityId)).toBe('done')
    expect(await noteOf(id)).toMatchObject({ repositoryId: API, body: NOTE.body })
  })

  test('an entry from before its history was kept still brings the note back', async () => {
    const id = await addNote()
    const change = await deleteMemoryNote('juan', id)
    const activityId = change?.activityId as string
    const [entry] = await db.select().from(memoryActivity).where(eq(memoryActivity.id, activityId))
    const stored = Object.entries(entry?.before ?? {})
    const before = Object.fromEntries(
      stored.filter(([field]) => !['uses', 'lastUsedAt', 'createdAt'].includes(field)),
    )
    await db.update(memoryActivity).set({ before }).where(eq(memoryActivity.id, activityId))
    expect(await undo('juan', activityId)).toBe('done')
    expect(await noteOf(id)).toMatchObject({ body: NOTE.body, uses: 0, lastUsedAt: null })
  })

  test('after a reinstall it comes back under the new installation', async () => {
    const id = await addNote()
    const change = await deleteMemoryNote('juan', id)
    await db
      .insert(organization)
      .values({ installationId: 2, login: 'netko', accountType: 'Organization' })
    await db.insert(organizationMember).values({ installationId: 2, userId: 'juan' })
    await db.update(repository).set({ installationId: 2 })
    await db.update(memoryActivity).set({ installationId: 2 })
    await db.delete(organization).where(eq(organization.installationId, NETKO))
    expect(await undo('juan', change?.activityId as string)).toBe('done')
    expect(await noteOf(id)).toMatchObject({ installationId: 2, body: NOTE.body })
  })
})

describe('undoing an undo', () => {
  const lastUndo = async () => {
    const entries = await db.select().from(memoryActivity).where(isNull(memoryActivity.undoneAt))
    return entries.findLast(({ action }) => action === 'undone')?.id as string
  }

  test('brings back the later text that taking back an old edit replaced', async () => {
    const id = await addNote()
    const first = await updateMemoryNote('juan', id, { body: 'Reworded.' })
    await updateMemoryNote('juan', id, { body: 'Reworded again.' })
    expect(await undo('juan', first?.activityId as string)).toBe('done')
    expect(await noteOf(id)).toMatchObject({ body: NOTE.body })
    expect(await undo('juan', await lastUndo())).toBe('done')
    expect(await noteOf(id)).toMatchObject({ body: 'Reworded again.' })
  })

  test('takes a revived note away again, and that can be undone as well', async () => {
    const id = await addNote()
    const change = await deleteMemoryNote('juan', id)
    expect(await undo('juan', change?.activityId as string)).toBe('done')
    expect(await undo('juan', await lastUndo())).toBe('done')
    expect(await noteOf(id)).toBeUndefined()
    expect(await undo('juan', await lastUndo())).toBe('done')
    expect(await noteOf(id)).toMatchObject({ body: NOTE.body })
  })

  test('an entry that never kept what was before never takes the note away', async () => {
    const id = await addNote()
    const change = await updateMemoryNote('juan', id, { status: 'retired' })
    const activityId = change?.activityId as string
    await db.update(memoryActivity).set({ before: null }).where(eq(memoryActivity.id, activityId))
    expect(await undo('juan', activityId)).toBe('already-undone')
    expect(await noteOf(id)).toMatchObject({ status: 'retired' })
  })
})

describe('undoing an edit', () => {
  test('restores what was written and keeps what the reviewer did with it since', async () => {
    const id = await addNote()
    const change = await updateMemoryNote('juan', id, {
      body: 'Something else.',
      status: 'retired',
    })
    await markMemoryUsed([id])
    expect(await undo('juan', change?.activityId as string)).toBe('done')
    expect(await noteOf(id)).toMatchObject({ body: NOTE.body, status: 'active', uses: 1 })
  })

  test('does not bring back a note that was deleted since: undoing the deletion does', async () => {
    const id = await addNote()
    const edit = await updateMemoryNote('juan', id, { body: 'Reworded.' })
    const deletion = await deleteMemoryNote('juan', id)
    expect(await undo('juan', edit?.activityId as string)).toBe('note-gone')
    expect(await noteOf(id)).toBeUndefined()
    expect(await undoneCount()).toBe(0)

    expect(await undo('juan', deletion?.activityId as string)).toBe('done')
    expect(await noteOf(id)).toMatchObject({ body: 'Reworded.' })
    expect(await undo('juan', edit?.activityId as string)).toBe('done')
    expect(await noteOf(id)).toMatchObject({ body: NOTE.body })
  })

  test('leaves a note retired that somebody retired since', async () => {
    const id = await addNote()
    const edit = await updateMemoryNote('juan', id, { body: 'Reworded.' })
    await updateMemoryNote('juan', id, { status: 'retired' })
    expect(await undo('juan', edit?.activityId as string)).toBe('done')
    expect(await noteOf(id)).toMatchObject({ body: NOTE.body, status: 'retired' })
  })

  test('of two edits at once, each remembers the text it replaced', async () => {
    const id = await addNote()
    await Promise.all(['First.', 'Second.'].map((body) => updateMemoryNote('juan', id, { body })))
    const edits = await db.select().from(memoryActivity).where(eq(memoryActivity.action, 'edited'))
    const textOf = (snapshot: unknown) => (snapshot as { body: string }).body
    const replaced = edits.map(({ before }) => textOf(before))
    expect(replaced).toContain(NOTE.body)
    expect(edits.map(({ after }) => textOf(after))).toContain(
      replaced.find((text) => text !== NOTE.body) as string,
    )
  })

  test('a note someone may not touch is neither changed nor recorded', async () => {
    const id = await addNote()
    const entries = await db.$count(memoryActivity)
    expect(await updateMemoryNote('stranger', id, { body: 'Mine now.' })).toBeNull()
    expect(await deleteMemoryNote('stranger', id)).toBeNull()
    expect(await db.$count(memoryNote)).toBe(1)
    expect(await db.$count(memoryActivity)).toBe(entries)
  })
})
