import { expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import type { AlertFiring, AlertRule } from '@/integrations/alerts-api'
import type { Integration } from '@/integrations/studio-api'
import type { WhiskersRelease, WhiskersReleaseCommit } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { RuleRow } from './alerts/rules-page/rule-row'
import { DestinationLine } from './alerts/shared/destination-line'
import { FiringRow } from './alerts/shared/firing-list/firing-row'
import { ConnectionRow } from './integrations/connection-row'
import type { ConnectionEntry } from './integrations/lib'
import { ReleaseListRow } from './releases/release-list/release-list-row'
import { CommitRow } from './shared/release-ui'

const AT = new Date('2026-10-05T10:00:00Z')

const RULE = {
  id: 'rule-1',
  name: 'Production issues',
  organization: 'acme-labs',
  triggers: ['new_issue'],
  projectIds: [],
  destinationIds: [],
  state: 'armed',
  lastFiredAt: null,
} as unknown as AlertRule

const FIRING = {
  id: 'firing-1',
  ruleId: 'rule-1',
  ruleName: 'Production issues',
  subjectKind: 'issue',
  subjectRef: 'issue-1',
  title: 'New issue in storefront',
  text: 'TypeError',
  status: 'failed',
  deliveries: [{ name: 'PagerDuty bridge', isDelivered: false, error: 'webhook answered 503' }],
  createdAt: AT,
} as unknown as AlertFiring

const DESTINATION = {
  kind: 'webhook',
  urlHost: 'alerts.acme.dev',
  organization: 'acme-labs',
  lastError: null,
  lastDeliveredAt: AT,
} as unknown as Integration

const RELEASE = {
  release: 'web@4.12.0',
  projectId: '7',
  newIssues: 3,
  regressedIssues: 1,
  events: 40,
  trend: [],
  firstSeen: AT,
  environments: [
    { name: 'production', isLive: true, deployedAt: AT, lastSeen: AT },
    { name: 'staging', isLive: false, deployedAt: AT, lastSeen: AT },
  ],
} as unknown as WhiskersRelease

const COMMIT = {
  sha: 'b7e2c4d',
  message: 'ship it',
  authorName: 'Ana',
  authorLogin: 'ana',
  authorAvatar: null,
  committedAt: AT,
  prNumber: 12,
  review: null,
} as unknown as WhiskersReleaseCommit

const CONNECTION = {
  name: 'GitHub',
  status: 'ready',
  ring: { state: 'closed', tone: 'neutral', label: 'Connected' },
  state: 'acme-labs · reviews pull requests in 3 of 4 repositories',
  seen: null,
  link: { label: 'GitHub settings', to: '/console/settings/github' },
} as unknown as ConnectionEntry

const LINES: [string, ReactNode][] = [
  [
    'a rule',
    <RuleRow
      key="rule"
      entry={{ rule: RULE, names: { projects: [], destinations: [] } }}
      isOwnerShown
      onMutedChange={() => {}}
    />,
  ],
  ['an alert', <FiringRow key="firing" firing={FIRING} isRuleShown />],
  ['a destination', <DestinationLine key="line" destination={DESTINATION} isOwnerShown />],
  [
    'a release',
    <ReleaseListRow key="release" release={RELEASE} projectName="checkout-api" scale={1} />,
  ],
  [
    'a commit',
    <CommitRow key="commit" commit={COMMIT} repository="acme/web">
      touched the file
    </CommitRow>,
  ],
  ['a connection', <ConnectionRow key="connection" entry={CONNECTION} />],
]

test.each(LINES)('%s: folded over two lines, none starts with the dot', async (_, line) => {
  const text = (await renderPage(line)).replaceAll(/<[^>]+>/g, '')
  expect(text).toContain('\u00a0· ')
  expect(text).not.toContain(' · ')
})
