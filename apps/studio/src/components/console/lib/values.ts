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
      { keys: ['mod', 'k'], label: 'Open the command menu' },
      { keys: ['/'], label: 'Search the list on this page' },
      { keys: ['z'], label: 'Undo, while a message offers it' },
      { keys: ['['], label: 'Fold or unfold the sidebar', needsSidebar: true },
      { keys: ['escape'], label: 'Close, or leave the search field' },
      { keys: ['?'], label: 'Show these shortcuts' },
    ],
  },
  {
    title: 'Go to',
    entries: GO_TARGETS.map((target) => ({ keys: ['g', target.key], label: target.label })),
  },
  {
    title: 'Lists',
    entries: [
      { keys: ['j'], otherwise: ['down'], label: 'Next row' },
      { keys: ['k'], otherwise: ['up'], label: 'Previous row' },
      { keys: ['enter'], label: 'Open the row' },
    ],
  },
  {
    title: 'Inbox',
    entries: [
      { keys: ['e'], label: 'Mark as done, resolve or mute' },
      { keys: ['s'], label: 'Snooze, or end the snooze' },
      { keys: ['i'], label: 'Assign' },
      { keys: ['enter'], label: 'Open the page of what is shown' },
    ],
  },
  {
    title: 'Issues',
    entries: [
      { keys: ['x'], label: 'Pick the issue at hand' },
      { keys: ['shift', 'x'], label: 'Pick every issue up to it' },
      { keys: ['escape'], label: 'Let go of the picked ones' },
    ],
  },
  {
    title: 'An issue, or the picked ones',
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
