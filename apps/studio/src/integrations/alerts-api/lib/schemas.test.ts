import { describe, expect, it } from 'bun:test'
import { alertCreatedSchema, alertFiringListSchema, alertRuleListSchema } from './schemas'

const AT = '2026-10-05T10:00:00.000Z'

const RULE = {
  id: 'rule-1',
  installationId: 1,
  organization: 'acme-labs',
  name: 'Production issues',
  triggers: ['new_issue'],
  projectIds: [],
  environment: null,
  minLevel: null,
  release: null,
  threshold: 100,
  windowMinutes: 60,
  notifyAll: true,
  destinationIds: [],
  actionIntervalMinutes: 30,
  defaultFor: null,
  state: 'armed',
  lastFiredAt: null,
  lastEvaluatedAt: null,
  createdAt: AT,
  updatedAt: AT,
}

const FIRING = {
  id: 'firing-1',
  ruleId: 'rule-1',
  ruleName: 'Production issues',
  installationId: 1,
  trigger: 'new_issue',
  subjectKind: 'issue',
  subjectRef: 'issue-1',
  projectId: null,
  title: 'New issue in storefront',
  text: 'TypeError',
  url: null,
  status: 'delivered',
  deliveries: [],
  createdAt: AT,
}

describe('a console from before the last deploy', () => {
  it('still lists every rule when one of them watches for something newer than itself', () => {
    const rules = alertRuleListSchema.parse([
      { ...RULE, triggers: ['new_issue', 'invented_tomorrow'] },
      { ...RULE, id: 'rule-2', triggers: ['invented_tomorrow'] },
    ])
    expect(rules.map((rule) => rule.triggers)).toEqual([['new_issue'], []])
  })

  it('still lists every alert, without a reason it cannot name', () => {
    const firings = alertFiringListSchema.parse([{ ...FIRING, trigger: 'invented_tomorrow' }])
    expect(firings[0]?.trigger).toBeNull()
  })
})

describe('a rule that waits for a destination', () => {
  it('has a state of its own, whether it is read or was just saved', () => {
    const [waiting, muted] = alertRuleListSchema.parse([
      { ...RULE, state: 'muted', isWaiting: true },
      { ...RULE, state: 'muted', isWaiting: false },
    ])
    expect(waiting?.state).toBe('waiting')
    expect(muted?.state).toBe('muted')
    expect(alertCreatedSchema.parse({ id: 'rule-1', state: 'muted', isWaiting: true })).toEqual({
      id: 'rule-1',
      state: 'waiting',
    })
  })
})

describe('a studio from before this one', () => {
  it('answers rules and alerts without what it does not know yet', () => {
    const [rule] = alertRuleListSchema.parse([RULE])
    const [firing] = alertFiringListSchema.parse([FIRING])
    expect(rule?.destinationCount).toBeUndefined()
    expect(firing?.isSending).toBeUndefined()
  })
})
