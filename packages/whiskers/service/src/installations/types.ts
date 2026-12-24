/** Studio's word on an installation: whether a member let it in, and whether it was ever told of it. */
export interface InstallationStanding {
  isApproved: boolean
  isKnown: boolean
}

/** Mirrors studio's `InstallationSeenSchema`. */
export interface InstallationSeen {
  installationId: number
  account: { id: number; login: string; avatarUrl: string | null; type: 'User' | 'Organization' }
  installedBy: string | null
}
