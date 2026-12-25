import { DAY_MS } from '../shared/time'
import type { ProjectLink } from './types'

/** When GitHub was last asked in vain for a repository that no account lists. */
const lost = new Map<string, number>()
const keyOf = ({ projectId, slug }: ProjectLink) => `${projectId} ${slug}`

export const noteLost = (link: ProjectLink): void => void lost.set(keyOf(link), Date.now())
export const noteFound = (link: ProjectLink): void => void lost.delete(keyOf(link))

/** It is gone, or nobody lets the App read it. Nobody looks for it again before a day is over. */
export const isLost = (link: ProjectLink): boolean =>
  Date.now() - (lost.get(keyOf(link)) ?? 0) <= DAY_MS
