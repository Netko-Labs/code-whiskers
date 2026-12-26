import { expect, test } from 'bun:test'
import type { ReactNode } from 'react'
import { ROW_FACT } from '@/components/shared/data-list'
import type { AlertFiring, AlertRule } from '@/integrations/alerts-api'
import type { Integration } from '@/integrations/studio-api'
import type { WhiskersRelease, WhiskersReleaseCommit } from '@/integrations/whiskers'
import { renderPage } from '@/shared/render-page'
import { RuleRow } from './alerts/rules-page/rule-row'
import { DestinationLine } from './alerts/shared/destination-line'
import { FiringRow } from './alerts/shared/firing-list/firing-row'
import { PullRequestRow } from './code-review/pull-requests/pull-request-row'
import { pull } from './code-review/shared/review-fixtures'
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
  deliveries: [
    { name: '#eng-alerts', isDelivered: true, error: null },
    { name: 'PagerDuty bridge', isDelivered: false, error: 'webhook answered 503' },
  ],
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
  authorName: 'Ana Maria',
  authorLogin: 'ana-maria',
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
  [
    'a pull request',
    <PullRequestRow
      key="pull"
      pull={pull({ number: 41, author: 'ana', isDraft: true, stackNumber: 119, stackPosition: 3 })}
      repository="web"
      isPaused
      arrival={undefined}
    />,
  ],
]

test.each(LINES)('%s: folded over two lines, none starts with the dot', async (_, line) => {
  const text = (await renderPage(line)).replaceAll(/<[^>]+>/g, '')
  expect(text).toContain('\u00a0· ')
  expect(text).not.toContain(' · ')
})

/** Safari breaks a line between a block and what follows it: a dot out there would start the next one. */
test.each([
  ['a rule', ['acme-labs']],
  ['an alert', ['reached #eng-alerts\u00a0·', 'PagerDuty bridge answered 503']],
  ['a destination', ['Webhook\u00a0· alerts.acme.dev\u00a0·', 'acme-labs\u00a0·', 'delivered']],
  ['a release', ['checkout-api']],
  ['a commit', ['ana-maria\u00a0·', '#12\u00a0·', 'touched the file']],
  [
    'a pull request',
    [
      'web#41\u00a0·',
      'ana\u00a0·',
      'Draft\u00a0·',
      'Reviews paused\u00a0·',
      'Layer 3 of stack #119',
    ],
  ],
])('%s: folded, every fact is a block of its own with its dot inside', async (row, facts) => {
  const html = await renderPage(new Map(LINES).get(row))
  const blocks = html.split(`<span class="${ROW_FACT}`).slice(1)
  expect(blocks.map((block) => block.replace(/^[^>]*>/, '').replaceAll(/<[^>]+>/g, ''))).toEqual(
    facts.map((fact) => expect.stringMatching(new RegExp(`^${fact}`))),
  )
})

/** As a block a name of two lines is as wide as the row, and sends the fact after it to a third. */
test.each(['a rule', 'an alert'])('%s: its facts go on where a long name ends', async (row) => {
  const html = await renderPage(new Map(LINES).get(row))
  const [lead = ''] = html.split(`<span class="${ROW_FACT}">`)
  expect(lead.replaceAll(/<[^>]+>/g, '')).toEndWith('Production issues\u00a0· ')
})
