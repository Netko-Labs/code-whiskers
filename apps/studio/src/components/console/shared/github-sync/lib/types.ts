export type GithubSyncNow = {
  sync: () => void
  isPending: boolean
}

export type SyncNowProps = {
  /** What the page it stands on asks GitHub for. */
  title: string
}

export type GithubActionsProps = {
  syncTitle: SyncNowProps['title']
  addLabel: string
  addTitle: string
  /** Where the App is installed, unless the page itself offers that. */
  installUrl: string | undefined
  isLoading: boolean
}
