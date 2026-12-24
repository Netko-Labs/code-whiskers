import type { ReleaseIssuesQuery } from '@code-whiskers/whiskers-domain'
import type { IssuePage } from '../tracker/types'
import { findRelease } from './find-release'
import { neighboursOf, releaseIssuePageOf } from './release-issues'
import { cursorOf } from './utils'

/** The rest of one list of a release. `undefined`: no such release; `null`: not our cursor. */
export const getReleaseIssues = async (
  query: ReleaseIssuesQuery,
): Promise<IssuePage | null | undefined> => {
  const cursor = cursorOf(query.cursor, 'count')
  if (cursor === null) return null
  const found = await findRelease(query)
  if (!found) return undefined
  const { issues, nextCursor, total } = await releaseIssuePageOf(
    query.list,
    found.release,
    await neighboursOf(found.release),
    { cursor, limit: query.limit },
  )
  return { issues, nextCursor, total }
}
