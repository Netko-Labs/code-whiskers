import type { AccessSnapshot } from './types'

/** Worth remembering: a whole answer, with something to show for it. */
export const isSettled = (snapshot: AccessSnapshot): boolean =>
  snapshot.isComplete && snapshot.organizations.length > 0
