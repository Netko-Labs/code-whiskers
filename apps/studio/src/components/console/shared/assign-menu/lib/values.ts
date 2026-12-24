import type { AssignChoices } from './types'

export const MENU_NOTES: Record<AssignChoices['state'], string> = {
  ready: 'Assign to',
  loading: 'Loading teammates…',
  failed: 'Teammates did not load',
  empty: 'Teammates appear after the GitHub sync',
}
