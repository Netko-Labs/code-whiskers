import { projectKeyTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { createTouch } from '../shared/touch'
import { KEY_TOUCH_INTERVAL_MS } from './constants'

const touch = createTouch(KEY_TOUCH_INTERVAL_MS)

export function touchKey(keyId: string): void {
  touch(keyId, (now) =>
    db.update(projectKeyTable).set({ lastUsedAt: now }).where(eq(projectKeyTable.id, keyId)),
  )
}
