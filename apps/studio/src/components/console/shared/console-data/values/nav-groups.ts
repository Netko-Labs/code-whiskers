import {
  IconAlertCircle,
  IconArrowBackUp,
  IconBellRinging,
  IconBookmark,
  IconBoxMultiple,
  IconBrain,
  IconClock,
  IconFolders,
  IconGitCommit,
  IconGitPullRequest,
  IconInbox,
  IconKey,
  IconLayoutDashboard,
  IconPlug,
  IconScript,
  IconSettings,
  IconTag,
  IconTopologyStar3,
  IconUser,
  IconUsers,
} from '@tabler/icons-react'
import type { ConsoleNavGroup, ConsoleNavItem } from '../../console-model'

const TRIAGE_ROUTE = '/console/triage/$bucket'

/** The page of one review, opened from a pull request. */
const REVIEW_PAGES = ['/console/reviews']

/** Always visible above the groups: what needs a person right now. */
export const NAV_PRIMARY: ConsoleNavItem[] = [
  { label: 'Overview', icon: IconLayoutDashboard, to: '/console/overview' },
  { label: 'Inbox', icon: IconInbox, to: TRIAGE_ROUTE, params: { bucket: 'inbox' } },
  { label: 'Assigned to me', icon: IconUser, to: TRIAGE_ROUTE, params: { bucket: 'assigned' } },
  { label: 'Snoozed', icon: IconClock, to: TRIAGE_ROUTE, params: { bucket: 'snoozed' } },
]

export const NAV_GROUPS: ConsoleNavGroup[] = [
  {
    label: 'Errors',
    items: [
      { label: 'Issues', icon: IconAlertCircle, to: '/console/issues' },
      { label: 'Regressions', icon: IconArrowBackUp, to: '/console/regressions' },
      { label: 'Releases', icon: IconTag, to: '/console/releases' },
      { label: 'Alerts', icon: IconBellRinging, to: '/console/alerts' },
    ],
  },
  {
    label: 'Code review',
    items: [
      {
        label: 'Pull requests',
        icon: IconGitPullRequest,
        to: '/console/pull-requests',
        covers: REVIEW_PAGES,
      },
      { label: 'Repositories', icon: IconFolders, to: '/console/repositories' },
      { label: 'Codebase map', icon: IconTopologyStar3, to: '/console/codebase-map' },
      { label: 'Memory', icon: IconBrain, to: '/console/memory' },
    ],
  },
  {
    label: 'Telemetry',
    items: [
      { label: 'Live logs', icon: IconScript, to: '/console/live-logs' },
      { label: 'Traces', icon: IconGitCommit, to: '/console/traces' },
      { label: 'Services', icon: IconBoxMultiple, to: '/console/services' },
      { label: 'Saved queries', icon: IconBookmark, to: '/console/saved-queries' },
    ],
  },
  {
    label: 'Organization',
    items: [
      { label: 'Members', icon: IconUsers, to: '/console/settings/members' },
      { label: 'Integrations', icon: IconPlug, to: '/console/integrations' },
      { label: 'API keys', icon: IconKey, to: '/console/settings/api-keys' },
      {
        label: 'Settings',
        icon: IconSettings,
        to: '/console/settings/general',
        covers: ['/console/settings/github', '/console/settings/account'],
      },
    ],
  },
]

/** A phone's thumb row: the four places you go to act; the rest is one tap further, under More. */
export const TAB_ITEMS: ConsoleNavItem[] = [
  ...NAV_PRIMARY.slice(0, 2),
  {
    label: 'Issues',
    icon: IconAlertCircle,
    to: '/console/issues',
    covers: ['/console/regressions'],
  },
  {
    label: 'Pull requests',
    icon: IconGitPullRequest,
    to: '/console/pull-requests',
    covers: REVIEW_PAGES,
  },
]

/** The collapsed rail keeps one door into each surface; every other page is under More. */
export const RAIL_ITEMS: ConsoleNavItem[] = [
  ...NAV_PRIMARY.slice(0, 3),
  {
    label: 'Issues',
    icon: IconAlertCircle,
    to: '/console/issues',
    covers: ['/console/regressions'],
  },
  {
    label: 'Pull requests',
    icon: IconGitPullRequest,
    to: '/console/pull-requests',
    covers: REVIEW_PAGES,
  },
  { label: 'Live logs', icon: IconScript, to: '/console/live-logs' },
  { label: 'Traces', icon: IconGitCommit, to: '/console/traces' },
  {
    label: 'Settings',
    icon: IconSettings,
    to: '/console/settings/general',
    covers: ['/console/settings'],
  },
]
