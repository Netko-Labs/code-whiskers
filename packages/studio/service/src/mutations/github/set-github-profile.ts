import { user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { eq } from 'drizzle-orm'
import type { GithubProfile } from './types'

export const setGithubProfile = async (
  userId: string,
  { login, name, avatarUrl }: GithubProfile,
): Promise<void> => {
  await db
    .update(user)
    .set({ githubLogin: login, name: name || login, image: avatarUrl })
    .where(eq(user.id, userId))
}
