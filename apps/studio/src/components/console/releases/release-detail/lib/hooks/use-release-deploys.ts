import {
  type WhiskersDeployEntry,
  type WhiskersReleaseDetail,
  whiskersReleaseDeployPages,
} from '@/integrations/whiskers'
import type { PagedList } from '../types'
import { uniqueById } from '../utils'
import { useSeededPages } from './use-seeded-pages'

/** This release's own deploys, newest first. */
export function useReleaseDeploys(detail: WhiskersReleaseDetail): PagedList<WhiskersDeployEntry> {
  const { projectId, version } = detail.release
  // An older worker mixes in the project's other releases.
  const own = detail.deploys.filter((deploy) => deploy.isThisRelease)
  const total = detail.stats.deploys ?? own.length
  const { pages, ...rest } = useSeededPages(whiskersReleaseDeployPages({ projectId, version }), {
    deploys: own,
    nextCursor: detail.cursors.deploys,
    total,
  })
  return { ...rest, total, rows: uniqueById(pages.flatMap((page) => page.deploys)) }
}
