import { projectKeyTable, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { and, eq, inArray } from 'drizzle-orm'
import { announce } from '../../realtime'
import { postToStudio } from '../../shared/studio'

async function turnKeysOff(projectId: string): Promise<string[]> {
  const turnedOff = await db
    .update(projectKeyTable)
    .set({ isEnabled: false })
    .where(and(eq(projectKeyTable.projectId, projectId), eq(projectKeyTable.isEnabled, true)))
    .returning({ id: projectKeyTable.id })
  return turnedOff.map((key) => key.id)
}

/**
 * Events share a lock on their project's row; while they keep coming in, a deletion never gets it.
 * So the keys stop working first, in a write of their own, and work again if the deletion fails.
 */
async function removeProject(id: string): Promise<boolean> {
  const keys = await turnKeysOff(id)
  try {
    // It takes its time, and what shares its connection would wait for it: a transaction shares none.
    const removed = await db.transaction((tx) =>
      tx.delete(projectTable).where(eq(projectTable.id, id)).returning({ id: projectTable.id }),
    )
    return removed.length > 0
  } catch (error) {
    await db
      .update(projectKeyTable)
      .set({ isEnabled: true })
      .where(inArray(projectKeyTable.id, keys))
    throw error
  }
}

/**
 * Keys, issues, events, logs and spans go with the project (FK cascade). Studio is told so it can
 * drop the triage rows under `project:<id>`; ids come from a sequence, so none is ever reused.
 */
export async function deleteProject(id: string): Promise<boolean> {
  if (!(await removeProject(id))) return false
  for (const topic of ['issues', 'logs', 'traces'] as const) announce(topic)
  void postToStudio('projects/deleted', { projectId: id })
  return true
}
