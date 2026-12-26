import { describe, expect, test } from 'bun:test'
import { roundRing } from '../../../shared/ring-state'
import type { RuleShape } from './types'
import {
  conditionText,
  rhythmText,
  ruleSentence,
  sentenceText,
  suggestedName,
  toggleTrigger,
} from './utils'
import { RULE_NAME_MAX, TRIGGER_COPY, TRIGGER_GROUPS } from './values'

const rule = (overrides: Partial<RuleShape> = {}): RuleShape => ({
  triggers: ['new_issue'],
  projectIds: [],
  environment: null,
  minLevel: null,
  release: null,
  threshold: 100,
  windowMinutes: 60,
  actionIntervalMinutes: 30,
  ...overrides,
})

const read = (
  shape: RuleShape,
  projects: string[] | null = [],
  destinations: string[] | number = ['#ops'],
) => sentenceText(ruleSentence(shape, { projects, destinations }))

describe('toggleTrigger', () => {
  test('issue events combine and never empty out', () => {
    expect(toggleTrigger(['new_issue'], 'issue_regressed')).toEqual([
      'new_issue',
      'issue_regressed',
    ])
    expect(toggleTrigger(['new_issue', 'issue_regressed'], 'new_issue')).toEqual([
      'issue_regressed',
    ])
    expect(toggleTrigger(['new_issue'], 'new_issue')).toEqual(['new_issue'])
  })

  test('a rate or review trigger replaces the selection, and an event replaces it back', () => {
    expect(toggleTrigger(['new_issue', 'issue_regressed'], 'error_rate')).toEqual(['error_rate'])
    expect(toggleTrigger(['error_rate'], 'new_issue')).toEqual(['new_issue'])
  })
})

describe('ruleSentence', () => {
  test('says what, where and who, and nothing about a filter nobody set', () => {
    expect(read(rule({ environment: 'production' }))).toBe(
      'When a new issue appears in production, tell #ops',
    )
    expect(read(rule())).toBe('When a new issue appears, tell #ops')
  })

  test('projects still to be chosen never read as every project', () => {
    expect(read(rule(), null)).toBe('When a new issue appears in no project yet, tell #ops')
    expect(read(rule({ triggers: ['error_rate'] }), null)).toStartWith('When no project yet gets')
  })

  test('every filter that narrows the rule is in it', () => {
    const narrow = rule({
      triggers: ['new_issue', 'issue_regressed'],
      environment: 'production',
      release: '2.4.1',
      minLevel: 'error',
    })
    expect(read(narrow, ['checkout-api', 'web'])).toBe(
      'When a new issue appears or a resolved one comes back in checkout-api or web on production in release 2.4.1 at error or above, tell #ops',
    )
  })

  test('a noisy project is named once, as the one that gets noisy', () => {
    const noisy = rule({ triggers: ['error_rate'], threshold: 50, windowMinutes: 5 })
    expect(read(noisy, ['checkout-api'])).toBe(
      'When checkout-api gets 50 errors in 5 minutes, tell #ops',
    )
    expect(read(noisy)).toBe('When a project gets 50 errors in 5 minutes, tell #ops')
  })

  test('a number still to be given is asked for, not read as zero', () => {
    const blank = rule({ triggers: ['error_rate'], threshold: 0 })
    expect(read(blank)).toBe('When a project gets ? errors in 1 hour, tell #ops')
    const parts = ruleSentence(blank, { projects: [], destinations: ['#ops'] })
    expect(parts.filter((part) => part.isMissing).map((part) => part.text)).toEqual(['? errors'])
  })

  test('reviews have projects but no environment, level or release', () => {
    const review = rule({ triggers: ['needs_human'], environment: 'production', minLevel: 'fatal' })
    expect(read(review, ['web'])).toBe('When a pull request needs a person in web, tell #ops')
  })

  test('names who hears it, counts the rest, and marks a rule that reaches nobody', () => {
    expect(read(rule(), [], ['#a', '#b'])).toEndWith('tell #a and #b')
    expect(read(rule(), [], ['#a', '#b', '#c', '#d'])).toEndWith('tell #a, #b and 2 others')
    expect(read(rule({ notifyAll: true }), [], ['#a', '#b', '#c'])).toEndWith(
      'tell all 3 destinations',
    )
    expect(read(rule(), [], 2)).toEndWith('tell 2 destinations')
    expect(ruleSentence(rule(), { projects: [], destinations: [] }).at(-1)).toEqual({
      text: 'nobody yet',
      isMissing: true,
    })
  })

  test('a trigger this tab has never heard of still reads', () => {
    expect(read(rule({ triggers: [] }))).toStartWith('When something this page does not know yet')
  })
})

test.each([
  ['mergeable', 'mergeable'],
  ['blocking_review', 'needs_changes'],
  ['needs_human', 'needs_human'],
] as const)('a rule about %s calls the verdict what its pull request does', (trigger, verdict) => {
  const ring = roundRing({ status: 'completed', verdict: null, loopVerdict: verdict })
  expect(TRIGGER_COPY[trigger].label.toLowerCase()).toContain(ring.label.toLowerCase())
})

test('the editor offers every trigger there is, once', () => {
  const offered = TRIGGER_GROUPS.flatMap(({ triggers }) => triggers)
  expect(offered.map(String).sort()).toEqual(Object.keys(TRIGGER_COPY).sort())
})

test('conditionText is the sentence without who hears it', () => {
  expect(conditionText(rule({ triggers: ['issue_frequency'], environment: 'production' }))).toBe(
    'an issue gets 100 events in 1 hour on production',
  )
})

test('rhythmText: news is told once, a condition that holds is throttled', () => {
  expect(rhythmText(rule())).toBe('Once per issue')
  expect(rhythmText(rule({ triggers: ['mergeable'] }))).toBe('Once per pull request')
  expect(rhythmText(rule({ triggers: ['review_failed'] }))).toBe('Once per push')
  expect(rhythmText(rule({ triggers: ['blocking_review'] }))).toBe(
    'Once per round, again for a new blocker',
  )
  expect(rhythmText(rule({ triggers: ['new_issue', 'issue_regressed'] }))).toBe(
    'At most once per issue every 30 minutes',
  )
})

describe('suggestedName', () => {
  test('names an unnamed rule after what it watches', () => {
    expect(suggestedName(rule({ environment: 'production' }), ['web'])).toBe(
      'New issues in web, production',
    )
    expect(
      suggestedName(rule({ triggers: ['error_rate'], threshold: 50, windowMinutes: 5 }), []),
    ).toBe('Over 50 errors in 5 minutes')
  })

  test('always fits the field it lands in', () => {
    const name = suggestedName(rule(), ['a'.repeat(60), 'b'.repeat(60)])
    expect(name.length).toBeLessThanOrEqual(RULE_NAME_MAX)
  })
})
