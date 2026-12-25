export type GithubSyncNow = {
  sync: () => void
  isPending: boolean
}

export type SyncNowProps = {
  /** What the page it stands on asks GitHub for. */
  title: string
}
