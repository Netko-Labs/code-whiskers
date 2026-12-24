import type { AccessSnapshot } from './types'

/** Worth remembering: GitHub answered every question, and there is something to show for it. */
export const isSettled = (snapshot: AccessSnapshot): boolean =>
  snapshot.organizations.length > 0 &&
  snapshot.unreadInstallationIds.length === 0 &&
  snapshot.listedInstallationIds.length === snapshot.organizations.length
