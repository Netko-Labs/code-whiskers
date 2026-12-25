import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  eventTable,
  issueTable,
  projectKeyTable,
  projectTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq, sql } from 'drizzle-orm'
import { deleteProject, ingestEvent, insertProject } from '../src/mutations'

const WEB = '71'
const API = '72'
const boom = (value: string) => ({ exception: { values: [{ type: 'Error', value }] } })
const projects = async () => (await db.select().from(projectTable)).map((row) => row.id).sort()

const keysOf = (projectId: string) =>
  db
    .select({ label: projectKeyTable.label, isEnabled: projectKeyTable.isEnabled })
    .from(projectKeyTable)
    .where(eq(projectKeyTable.projectId, projectId))
    .orderBy(projectKeyTable.label)

/** Stands in for a deletion that Postgres gives up on; it says whether the project's keys worked. */
async function withRefusedDeletion(run: () => Promise<void>): Promise<void> {
  await db.execute(sql`create function refuse_deletion() returns trigger language plpgsql as $$
    begin
      raise exception 'keys that work: %',
        (select count(*) from project_key where project_id = old.id and is_enabled);
    end $$`)
  await db.execute(sql`create trigger refused before delete on project
    for each row execute function refuse_deletion()`)
  try {
    await run()
  } finally {
    await db.execute(sql`drop function refuse_deletion cascade`)
  }
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await insertProject({ id: WEB, name: 'web', publicKey: 'a'.repeat(32) })
  await insertProject({ id: API, name: 'api', publicKey: 'b'.repeat(32) })
})

describe('deleting a project', () => {
  test('takes its issues and events along, and leaves the other projects alone', async () => {
    await ingestEvent(WEB, boom('web'))
    await ingestEvent(API, boom('api'))
    expect(await deleteProject(WEB)).toBe(true)
    expect(await projects()).toEqual([API])
    expect(await db.select().from(issueTable)).toMatchObject([{ projectId: API }])
    expect(await db.select().from(eventTable)).toMatchObject([{ projectId: API }])
    expect(await keysOf(API)).toMatchObject([{ isEnabled: true }])
    expect(await deleteProject(WEB)).toBe(false)
  })

  test('nothing waits for it: a large one takes seconds, on a connection of its own', async () => {
    const shared = spyOn(db, 'delete')
    await deleteProject(WEB)
    expect(shared).not.toHaveBeenCalled()
    expect(await projects()).toEqual([API])
    shared.mockRestore()
  })

  test('an event still on its way is dropped with the project', async () => {
    await deleteProject(WEB)
    expect(await ingestEvent(WEB, boom('late'))).toBeUndefined()
    expect(await db.select().from(issueTable)).toEqual([])
  })

  test('its keys stop working first, and work again when the project stays', async () => {
    await db
      .insert(projectKeyTable)
      .values({ projectId: WEB, label: 'z old', publicKey: 'c'.repeat(32), isEnabled: false })
    const before = await keysOf(WEB)
    await withRefusedDeletion(async () => {
      const refusal = await deleteProject(WEB).catch((error: Error) => error.cause)
      expect(String(refusal)).toContain('keys that work: 0')
    })
    expect(await projects()).toEqual([WEB, API])
    expect(await keysOf(WEB)).toEqual(before)
    expect(before.map((key) => key.isEnabled)).toEqual([true, false])
  })
})
