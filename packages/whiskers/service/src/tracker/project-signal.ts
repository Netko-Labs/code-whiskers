import { type Project, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { PROJECT_TOUCH_INTERVAL_MS } from './constants'
import type { ProjectSignal } from './types'

const COLUMNS = {
  event: 'lastEventAt',
  log: 'lastLogAt',
  span: 'lastSpanAt',
} as const satisfies Record<ProjectSignal, keyof Project>

const touchedAt = new Map<string, number>()

export function isSignalDue(projectId: string, signal: ProjectSignal, now: number): boolean {
  const key = `${signal}:${projectId}`
  const last = touchedAt.get(key)
  if (last !== undefined && now - last < PROJECT_TOUCH_INTERVAL_MS) return false
  touchedAt.set(key, now)
  return true
}

/** Fire-and-forget from ingest: the project is alive. The first signal of a kind is never held back. */
export function touchProject(projectId: string, signal: ProjectSignal): void {
  const now = Date.now()
  if (!isSignalDue(projectId, signal, now)) return
  void db
    .update(projectTable)
    .set({ [COLUMNS[signal]]: new Date(now) })
    .where(eq(projectTable.id, projectId))
    .catch(() => touchedAt.delete(`${signal}:${projectId}`))
}
