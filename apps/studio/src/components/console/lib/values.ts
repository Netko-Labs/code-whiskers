import type { GoTarget, ShortcutGroup } from './types'

export const GO_TARGETS: GoTarget[] = [
  { key: 'o', label: 'Overview', path: '/console/overview' },
  { key: 'i', label: 'Inbox', bucket: 'inbox' },
  { key: 'a', label: 'Assigned to me', bucket: 'assigned' },
  { key: 'e', label: 'Issues', path: '/console/issues' },
  { key: 'r', label: 'Releases', path: '/console/releases' },
  { key: 'p', label: 'Pull requests', path: '/console/pull-requests' },
  { key: 'l', label: 'Live logs', path: '/console/live-logs' },
  { key: 't', label: 'Traces', path: '/console/traces' },
  { key: 's', label: 'Services', path: '/console/services' },
  { key: 'b', label: 'Alerts', path: '/console/alerts' },
  { key: 'n', label: 'New project', path: '/console/projects/new' },
]

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'General',
    entries: [
      { keys: ['mod', 'k'], label: 'Search and run commands' },
      { keys: ['?'], label: 'Show keyboard shortcuts' },
      { keys: ['['], label: 'Collapse or expand the sidebar' },
      { keys: ['/'], label: 'Focus the search field on a list' },
    ],
  },
  {
    title: 'Go to',
    entries: GO_TARGETS.map((target) => ({ keys: ['g', target.key], label: target.label })),
  },
  {
    title: 'Lists',
    entries: [
      { keys: ['j'], label: 'Next row' },
      { keys: ['k'], label: 'Previous row' },
      { keys: ['enter'], label: 'Open the focused row' },
      { keys: ['x'], label: 'Pick an issue for a bulk change' },
      { keys: ['shift', 'x'], label: 'Pick every issue up to it' },
      { keys: ['escape'], label: 'Close a dialog or leave a field' },
    ],
  },
  {
    title: 'Triage',
    entries: [
      { keys: ['e'], label: 'Resolve the issue, or mark the item done' },
      { keys: ['s'], label: 'Snooze the item' },
      { keys: ['enter'], label: 'Open the selected item in full' },
    ],
  },
  {
    title: 'Issue, or the picked ones',
    entries: [
      { keys: ['e'], label: 'Resolve, or reopen' },
      { keys: ['shift', 'e'], label: 'Resolve in the next release' },
      { keys: ['s'], label: 'Snooze' },
      { keys: ['a'], label: 'Archive' },
      { keys: ['i'], label: 'Assign' },
      { keys: ['o'], label: 'Show the older event' },
      { keys: ['n'], label: 'Show the newer event' },
    ],
  },
]
