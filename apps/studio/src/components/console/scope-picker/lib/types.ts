export type ScopeCount = {
  /** How many need someone there; null until every list has answered. */
  count: number | null
  /** Some that wait were not read, and any of them may be there. */
  isFloor?: boolean
}

export type ScopeChoice = {
  value: string | null
  kind: 'all' | 'repository' | 'project'
  label: string
  /** Whose it is, where the list holds more than one owner's. */
  owner?: string
} & ScopeCount

export type ScopeChoices = {
  repositories: ScopeChoice[]
  /** Those nobody linked to a repository yet; the others are found under theirs. */
  projects: ScopeChoice[]
  all: ScopeChoice
  current: ScopeChoice
  /** The list is short because something is on its way, or did not arrive. */
  state: 'ready' | 'loading' | 'failed'
  pick: (value: string | null) => void
  retry: () => void
}

export type ScopePickerProps = {
  className?: string
}

export type ScopeMenuProps = {
  choices: ScopeChoices
  onClose: () => void
}

export type ScopeRowProps = {
  choice: ScopeChoice
  isCurrent: boolean
  onPick: (choice: ScopeChoice) => void
}
