import { spyOn } from 'bun:test'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import * as studio from '../../src/shared/studio/studio-client'
import { nameOf } from './cart'
import type { PullRequest } from './pull-request'

/** What the console answers about the findings it dismissed, with the note it was sent for each. */
export const suppressionsOf = ({ dismissed, toStudio }: PullRequest) =>
  dismissed.map((itemRef) => {
    const sent = toStudio.findLast(
      ({ path, body }) => path === 'findings/dismiss' && nameOf(body as LlmFinding) === itemRef,
    )
    const { note = null } = (sent?.body ?? {}) as { note?: string }
    return { itemKind: 'finding', itemRef, status: 'dismissed', note }
  })

/** From here on the console keeps the dismissals it is told of, as the real one does. */
export const keepDismissals = (pull: PullRequest) =>
  spyOn(studio, 'postToStudio').mockImplementation(async (path, body) => {
    pull.toStudio.push({ path, body })
    if (path === 'findings/dismiss') pull.dismissed.push(nameOf(body as LlmFinding))
    return true
  })
