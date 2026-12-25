import { octokitForUser } from './client'

/** Reviews name their author by GitHub login; the session only knows the display name. */
export async function getGithubLogin(userId: string): Promise<{ login: string | null }> {
  const github = await octokitForUser(userId)
  return { login: github?.profile.login ?? null }
}
