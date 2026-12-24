import type { RepositoryTab } from './types'

export const REPOSITORY_TABS: { key: RepositoryTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'watched', label: 'Watched' },
  { key: 'paused', label: 'Paused' },
]
