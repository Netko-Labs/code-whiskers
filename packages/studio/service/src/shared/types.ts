export interface LoopTiming {
  firstAfterMs: number
  everyMs: number
}

export interface RepositoryScope {
  owner: string
  name: string
}

export interface SettingChange<T> {
  value: T
  updatedAt: Date
}

/** A login or `owner/name`, before and now. */
export interface Rename {
  from: string
  to: string
}
