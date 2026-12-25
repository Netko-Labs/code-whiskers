import { getRepositoryName } from '../../queries'
import type { PrRef } from '../github'
import { askGithubInTime } from './pull-request'
import { followNews } from './reconcile'
import { refOfPull } from './utils'

/**
 * A pull request under the name its repository has now. Our rows are found by name and take a new
 * one with the next `pull_request` webhook, but any other webhook may be the first to use it, or
 * come late with the one from before. GitHub is asked then, and while it is silent this throws.
 */
export async function pullUnderCurrentName(ref: PrRef, repositoryId?: number): Promise<PrRef> {
  const known = repositoryId ? await getRepositoryName(repositoryId) : undefined
  if (!known || (known.owner === ref.owner && known.repo === ref.repo)) return ref
  const news = await askGithubInTime(ref)
  await followNews(news)
  // Another repository may have the name from before: ours is the later one then.
  return news.pull.repositoryId === repositoryId ? refOfPull(news.pull) : { ...ref, ...known }
}
