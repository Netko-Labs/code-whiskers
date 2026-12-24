export interface Member {
  id: string
  name: string
  image: string | null
  /** Null until the member's next GitHub sync records it. */
  githubLogin: string | null
  /** Logins of the approved installations they belong to; any one of them is their way in. */
  organizations: string[]
  /** When GitHub last confirmed they belong. */
  lastSyncedAt: Date
  /** When a session of theirs was last renewed, at most once a day; null once all have expired. */
  lastActiveAt: Date | null
}

export interface MemberRow {
  id: string
  name: string
  image: string | null
  githubLogin: string | null
  login: string
  syncedAt: Date
}

export interface StaleMember {
  userId: string
  /** GitHub's numeric account id, as better-auth stored it at sign-in. */
  githubAccountId: string
}

export interface ViewerStanding {
  /** Null until their first GitHub sync records it. */
  githubLogin: string | null
  hasAccess: boolean
}
