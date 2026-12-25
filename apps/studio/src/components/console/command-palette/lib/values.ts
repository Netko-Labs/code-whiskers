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

/** What people call a page that is not in its name, here or in the tool they come from. */
export const PAGE_KEYWORDS: Record<string, string[]> = {
  '/console/overview': ['dashboard', 'home'],
  '/console/issues': ['errors', 'exceptions', 'crashes', 'bugs'],
  '/console/pull-requests': ['prs', 'reviews', 'code review', 'merge'],
  '/console/codebase-map': ['hotspots', 'findings'],
  '/console/releases': ['deploys', 'deployments', 'versions', 'commits'],
  '/console/live-logs': ['tail', 'stream', 'patterns'],
  '/console/traces': ['spans', 'latency', 'performance'],
  '/console/memory': ['notes', 'rules', 'learnings', 'reviewer'],
  '/console/integrations': [
    'github',
    'slack',
    'discord',
    'webhook',
    'sentry',
    'opentelemetry',
    'otlp',
  ],
  '/console/settings/general': [
    'general',
    'instance',
    'limits',
    'retention',
    'usage',
    'cost',
    'reviewer',
    'model',
    'provider',
    'openrouter',
    'openai',
    'anthropic',
    'claude',
  ],
  '/console/settings/members': ['people', 'team', 'users', 'access'],
  '/console/settings/api-keys': ['mcp', 'agent', 'token'],
  '/console/settings/github': ['installations', 'app'],
  '/console/settings/account': ['profile', 'sessions', 'theme'],
}

export const PALETTE_PLACEHOLDER = 'Search issues, pull requests, pages…'
