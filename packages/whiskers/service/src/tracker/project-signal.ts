import { type Project, projectTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { createTouch } from '../shared/touch'
import { PROJECT_TOUCH_INTERVAL_MS } from './constants'
import type { ProjectSignal } from './types'

const COLUMNS = {
  event: 'lastEventAt',
  log: 'lastLogAt',
  span: 'lastSpanAt',
} as const satisfies Record<ProjectSignal, keyof Project>

const touch = createTouch(PROJECT_TOUCH_INTERVAL_MS)

/** From ingest: the project is alive. The first signal of a kind is never held back. */
export function touchProject(projectId: string, signal: ProjectSignal): void {
  touch(`${signal}:${projectId}`, (now) =>
    db
      .update(projectTable)
      .set({ [COLUMNS[signal]]: now })
      .where(eq(projectTable.id, projectId)),
  )
}
