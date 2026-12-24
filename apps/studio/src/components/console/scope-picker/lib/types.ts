export type ScopeChoice = {
  value: string | null
  kind: 'all' | 'repository' | 'project'
  label: string
  detail: string
  /** How many need someone there; null until every list has answered. */
  count: number | null
}

export type ScopeChoices = {
  repositories: ScopeChoice[]
  projects: ScopeChoice[]
  all: ScopeChoice
  current: ScopeChoice
  pick: (value: string | null) => void
}

export type ScopePickerProps = {
  className?: string
}
