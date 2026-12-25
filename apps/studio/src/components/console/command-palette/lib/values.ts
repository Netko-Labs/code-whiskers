import { IconListCheck } from '@tabler/icons-react'
import type { ConsoleNavItem } from '../../shared/console-model'
import type { PaletteGroup } from './types'

export const PALETTE_GROUPS: PaletteGroup[] = [
  'Issues',
  'Pull requests',
  'Go to',
  'Projects',
  'Actions',
]

/** Pages that are a tab of another one, so the navigation has no row for them. */
export const TAB_PAGES: ConsoleNavItem[] = [
  { label: 'Alert activity', icon: IconListCheck, to: '/console/alerts/activity' },
]

/** What people call a page that is not in its name. */
export const PAGE_KEYWORDS: Record<string, string[]> = {
  '/console/issues': ['errors', 'exceptions', 'crashes'],
  '/console/pull-requests': ['prs', 'reviews', 'code review'],
  '/console/live-logs': ['tail', 'stream'],
  '/console/traces': ['spans', 'latency', 'performance'],
  '/console/memory': ['notes', 'rules', 'reviewer'],
  '/console/integrations': ['github', 'slack', 'discord', 'webhook'],
  '/console/settings/general': ['general', 'reviewer', 'model', 'provider', 'instance', 'limits'],
  '/console/settings/api-keys': ['mcp', 'agent', 'token'],
  '/console/settings/github': ['installations', 'app'],
  '/console/settings/account': ['profile', 'sessions', 'theme'],
}

export const PALETTE_PLACEHOLDER = 'Search issues, pull requests, pages…'
