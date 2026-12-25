import type { PrRef } from './types'

export const nameOfPull = ({ owner, repo, prNumber }: PrRef): string =>
  `${owner}/${repo}#${prNumber}`

/** GitHub takes a name in any case, and what is kept for one pull request is kept once. */
export const keyOfPull = (ref: PrRef): string => nameOfPull(ref).toLowerCase()
