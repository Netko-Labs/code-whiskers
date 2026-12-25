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
