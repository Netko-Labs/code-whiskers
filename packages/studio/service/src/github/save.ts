import { unseenInstallations, welcomeSoon } from '../alerts'
import { type GithubSnapshot, saveGithubSnapshot } from '../mutations'

/**
 * Saves what GitHub says. An installation seen for the first time gets the default alert rules of
 * the projects that were there before it.
 */
export async function saveAndWelcome(userId: string, snapshot: GithubSnapshot): Promise<void> {
  const unseen = await unseenInstallations(snapshot.organizations)
  await saveGithubSnapshot(userId, snapshot)
  if (unseen.length > 0) welcomeSoon(unseen)
}
