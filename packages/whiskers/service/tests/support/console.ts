import { spyOn } from 'bun:test'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import * as studio from '../../src/shared/studio/studio-client'
import { nameOf } from './cart'
import type { PullRequest } from './pull-request'

/** From here on the console keeps the dismissals it is told of, as the real one does. */
export const keepDismissals = (pull: PullRequest) =>
  spyOn(studio, 'postToStudio').mockImplementation(async (path, body) => {
    pull.toStudio.push({ path, body })
    if (path === 'findings/dismiss') pull.dismissed.push(nameOf(body as LlmFinding))
    return true
  })
