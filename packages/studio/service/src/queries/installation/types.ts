export type InstallationStatus = 'approved' | 'waiting' | 'ignored'

export interface InstallationRecord {
  installationId: number
  login: string
  name: string | null
  avatarUrl: string | null
  accountType: 'User' | 'Organization'
  status: InstallationStatus
  /** The asker belongs to it, so it is one of their own ways in. */
  isMine: boolean
  /** GitHub login of whoever installed the App; null when GitHub never said. */
  installedBy: string | null
  /** When it was first seen here; null once approved. */
  requestedAt: Date | null
  /** The last time GitHub listed it for someone who signed in; null before that. */
  syncedAt: Date | null
  /** GitHub said the App was removed there. It stays approved for the day it comes back. */
  uninstalledAt: Date | null
  members: number
  repositories: number
  watched: number
}

export interface InstallationStanding {
  isApproved: boolean
  /** Approved, waiting or ignored; anything else studio has yet to be told about. */
  isKnown: boolean
}
