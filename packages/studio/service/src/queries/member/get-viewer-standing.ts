import { user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import { hasInstanceAccess } from '../github'
import type { ViewerStanding } from './types'

/** Who a signed-in person is to this instance; the session itself knows neither. */
export const getViewerStanding = async (userId: string): Promise<ViewerStanding> => {
  const [[person], hasAccess] = await Promise.all([
    db.select({ githubLogin: user.githubLogin }).from(user).where(eq(user.id, userId)),
    hasInstanceAccess(userId),
  ])
  return { githubLogin: person?.githubLogin ?? null, hasAccess }
}
