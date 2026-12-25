import { describe, expect, test } from 'bun:test'
import type { QueryClient } from '@tanstack/react-query'
import { type AlertRule, alertRulesQuery } from '@/integrations/alerts-api'
import {
  type WhiskersEventDetail,
  type WhiskersProject,
  whiskersIssueEventQuery,
  whiskersLatestIssueQuery,
  whiskersProjectEnvironmentsQuery,
} from '@/integrations/whiskers'
import { formatMessageTime } from '@/shared/format-date'
import { proseOf, renderPage } from '@/shared/render-page'
import { AT, issueRow, ruleRow } from '../console-fixtures'
import { ArrivalRow } from './arrival-row'
import { TEST_EVENT_TITLE } from './lib'

const PROJECT = { id: '7', name: 'web', repository: 'acme/web' } as WhiskersProject
const RULE = ruleRow({
  name: 'web: new or regressed in production',
  environment: 'production',
  projectIds: ['7'],
  state: 'armed',
})
const QUIET = 'The alert rule watches production, so it stays quiet about this one.'
const WAY_OUT = 'Watch any environment'
/** Later than its issue was asked for: another one of the same came in between. */
const RECEIVED = new Date(AT.getTime() + 5 * 60_000)

type Landing = {
  /** Undefined until the event itself is read. */
  from?: string | null
  title?: string
  rules?: AlertRule[]
  /** Null from a worker that does not say what a project reports. */
  reported?: string[] | null
  /** The console's own test event is stored beside what the app sent. */
  isTested?: boolean
}

/** The first error of a project, landing while its page waits for one. */
function landing({ from, title, rules = [RULE], reported = [], isTested }: Landing) {
  const issue = issueRow({ id: 'first', projectId: PROJECT.id, ...(title && { title }) })
  return (queryClient: QueryClient) => {
    const { queryKey } = whiskersLatestIssueQuery(PROJECT.id)
    queryClient.setQueryData<unknown>(queryKey, null)
    queryClient.setQueryData(alertRulesQuery().queryKey, rules)
    queryClient.setQueryData(
      whiskersProjectEnvironmentsQuery().queryKey,
      reported && [
        {
          projectId: PROJECT.id,
          environments: isTested ? [...reported, 'test'] : reported,
          appEnvironments: reported,
          hasUnnamed: false,
        },
      ],
    )
    if (from !== undefined) {
      queryClient.setQueryData(whiskersIssueEventQuery(issue.id, 'latest').queryKey, {
        environment: from,
        receivedAt: RECEIVED,
      } as WhiskersEventDetail)
    }
    // The row asks for the newest issue first and for the project next: it lands between the two.
    queryClient.getQueryCache().subscribe(({ type, query }) => {
      if (type === 'added' && query.queryKey[1] === 'project') {
        queryClient.setQueryData(queryKey, issue)
      }
    })
  }
}

const after = async (arrival: Landing) =>
  proseOf(
    await renderPage(<ArrivalRow project={PROJECT} isTelemetry={false} />, {
      seed: landing(arrival),
    }),
  )

describe('the first error of a project', () => {
  test('says where it came from, by the event itself', async () => {
    const received = formatMessageTime(RECEIVED)
    expect(await after({ from: 'prod' })).toContain(`Received from prod at ${received}.`)
    expect(await after({ from: null })).toContain(
      `Received at ${received}, without an environment.`,
    )
    expect(await after({})).toContain(`Received at ${formatMessageTime(AT)}.`)
  })

  test('says that the rule looks elsewhere, with the way out beside it', async () => {
    for (const from of ['prod', 'Production', null]) {
      const words = await after({ from })
      expect(words).toContain(QUIET)
      expect(words).toContain(WAY_OUT)
    }
  })

  test('says nothing of a rule that hears it, or only waits for its own', async () => {
    const heard: Landing[] = [
      { from: 'production' },
      { from: 'prod', rules: [{ ...RULE, environment: null }] },
      { from: 'prod', rules: [] },
      { from: 'staging', reported: ['production', 'staging'] },
    ]
    for (const words of await Promise.all(heard.map(after))) {
      expect(words).toContain('TypeError: cart is undefined')
      expect(words).not.toMatch(/quiet|Watch any/)
    }
  })

  test('says so of a rule for test, whatever the console sent there', async () => {
    const rules = [{ ...RULE, environment: 'test' }]
    expect(await after({ from: 'prod', rules, isTested: true })).toContain(
      'The alert rule watches test, so it stays quiet about this one.',
    )
  })

  test('says nothing before the event is read, and with a worker that does not say', async () => {
    for (const words of await Promise.all([{}, { from: 'prod', reported: null }].map(after))) {
      expect(words).toContain('Received')
      expect(words).not.toMatch(/quiet|Watch any/)
    }
  })

  test('leaves a rule that other projects share to its own page', async () => {
    const shared = { ...RULE, id: 'shared', projectIds: [] }
    const alone = await after({ from: 'prod', rules: [shared] })
    expect(alone).toContain(QUIET)
    expect(alone).not.toContain(WAY_OUT)
    const both = await after({ from: 'prod', rules: [RULE, shared] })
    expect(both).toContain('The alert rules watch production, so they stay quiet about this one.')
    expect(both).toContain(WAY_OUT)
  })
})

describe('the console’s own test event', () => {
  const landed = (rules: AlertRule[]) => after({ from: 'test', title: TEST_EVENT_TITLE, rules })

  test('is no word from the app, and no reason to change its rule', async () => {
    const words = await landed([RULE])
    expect(words).toContain('The test event landed')
    expect(words).not.toMatch(/quiet about this one|Watch any/)
  })

  test('says nothing of this project’s rule, which may watch any environment by now', async () => {
    const words = await landed([{ ...RULE, environment: null }])
    expect(words).toContain('alert rules for production stay quiet about it')
    expect(words).not.toMatch(/not the way out|alert rule watches/)
  })
})
